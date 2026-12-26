import { greatCircleKm, KM_PER_NM } from './distance.js';
import { ccdFuelKg } from './fuel.js';
import { CABINS } from './types.js';
import type {
  Aircraft,
  Alternative,
  Band,
  Cabin,
  FlightLeg,
  Methodology,
  ReferenceData,
  Result,
  Totals,
  TraceStep,
  Trip,
} from './types.js';

/**
 * Footprint of a trip under one methodology version and one reference-data version. Pure: the
 * same inputs always give the same result, including the trace.
 */
export function calculate(trip: Trip, m: Methodology, data: ReferenceData): Result {
  if (trip.legs.length === 0) {
    throw new Error('Trip has no legs');
  }
  if (!Number.isSafeInteger(trip.passengers) || trip.passengers < 1) {
    throw new Error(`Invalid passenger count: ${trip.passengers}`);
  }
  if (!CABINS.includes(trip.cabin)) {
    throw new Error(`Invalid cabin: ${trip.cabin}`);
  }
  const trace: TraceStep[] = [];
  let fuelPerPax = 0;
  trip.legs.forEach((leg, i) => {
    fuelPerPax += flightLegFuelPerPax(leg, i, trip.cabin, m, data, trace);
  });

  const combustion = fuelPerPax * m.fuelCo2.value;
  const production = fuelPerPax * m.fuelWtt.value;
  const nonCo2 = (multiplier: number): number => {
    return combustion * (multiplier - 1);
  };
  const withNonCo2 = (multiplier: number): number => {
    return combustion + production + nonCo2(multiplier);
  };
  const perPassenger: Totals = {
    combustion,
    production,
    nonCo2: nonCo2(m.nonCo2.value),
    total: withNonCo2(m.nonCo2.value),
  };
  const byValue = [...m.nonCo2.alternatives].sort((a, b) => a.value - b.value);
  const low = byValue[0]!;
  const high = byValue[byValue.length - 1]!;
  const rangeStep = (id: string, bound: Alternative): TraceStep => {
    return { id, value: withNonCo2(bound.value), unit: 'kg CO2e', sources: [bound.source] };
  };
  trace.push(
    {
      id: 'combustion', value: combustion, unit: 'kg CO2',
      factor: m.fuelCo2.value, sources: [m.fuelCo2.source],
    },
    {
      id: 'production', value: production, unit: 'kg CO2e',
      factor: m.fuelWtt.value, sources: [m.fuelWtt.source],
    },
    {
      id: 'nonCo2', value: perPassenger.nonCo2, unit: 'kg CO2e',
      factor: m.nonCo2.value - 1, sources: [m.nonCo2.source],
    },
    { id: 'total', value: perPassenger.total, unit: 'kg CO2e', sources: [] },
    rangeStep('rangeLow', low),
    rangeStep('rangeHigh', high),
  );

  return {
    methodology: m.version,
    data: data.version,
    perPassenger,
    trip: scale(perPassenger, trip.passengers),
    range: { low: withNonCo2(low.value), high: withNonCo2(high.value) },
    trace,
  };
}

function flightLegFuelPerPax(
  leg: FlightLeg,
  index: number,
  cabin: Cabin,
  m: Methodology,
  data: ReferenceData,
  trace: TraceStep[],
): number {
  const from = own(data.airports, leg.from);
  const to = own(data.airports, leg.to);
  if (!from || !to) {
    throw new Error(`Unknown airport in leg ${leg.from}-${leg.to}`);
  }
  if (leg.from === leg.to) {
    throw new Error(`Leg starts and ends at ${leg.from}`);
  }
  const gcKm = greatCircleKm(from, to, m.earthRadiusKm.value);
  const flownKm = gcKm * m.distanceFactor.value;
  const aircraft = pickAircraft(leg, flownKm, m, data);
  const ltoKg = aircraft.ltoFuelKg;
  const flownNm = flownKm / KM_PER_NM;
  const ccdKg = ccdFuelKg(aircraft, flownNm);
  const table = aircraft.ccdFuelKg;
  const extrapolated = flownNm < table[0]![0] || flownNm > table[table.length - 1]![0];
  const fuelKg = ltoKg + ccdKg;
  const cabinWeight = m.cabinWeights.value[aircraft.body][cabin];
  const seats = weightedSeats(aircraft, m);
  const passengerShare = inBand(m.passengerShare.value[aircraft.body], gcKm)!.share;
  const share = passengerShare * cabinWeight / (seats * m.loadFactor.value);
  const step = (id: string, value: number | string, unit: string, sources: string[]): void => {
    trace.push({ id, leg: index, value, unit, sources });
  };

  step('greatCircle', gcKm, 'km', [data.airportsSource, m.earthRadiusKm.source]);
  trace.push({
    id: 'flownDistance', leg: index, value: flownKm, unit: 'km',
    factor: m.distanceFactor.value, sources: [m.distanceFactor.source],
  });
  trace.push({
    id: 'aircraft',
    leg: index,
    value: aircraft.icao,
    unit: '',
    sources: leg.aircraft ? [] : [m.defaultAircraft.source],
    ...(leg.aircraft ? {} : { fallback: true }),
  });
  step('fuelLto', ltoKg, 'kg', [aircraft.source]);
  trace.push({
    id: 'fuelCcd',
    leg: index,
    value: ccdKg,
    unit: 'kg',
    sources: [aircraft.source],
    ...(extrapolated ? { extrapolated: true } : {}),
  });
  trace.push({
    id: 'cabin',
    leg: index,
    value: cabin,
    unit: '',
    sources: [aircraft.seatsSource],
    ...(aircraft.seats[cabin] ? {} : { notInLayout: true }),
  });
  step('cabinWeight', cabinWeight, m.cabinWeights.unit, [m.cabinWeights.source]);
  step('weightedSeats', seats, 'economy seats', [aircraft.seatsSource, m.cabinWeights.source]);
  step('loadFactor', m.loadFactor.value, m.loadFactor.unit, [m.loadFactor.source]);
  step('passengerShare', passengerShare, m.passengerShare.unit, [m.passengerShare.source]);
  step('fuelShare', share, 'fraction of fuel per passenger', []);
  step('fuelPerPassenger', fuelKg * share, 'kg', []);
  return fuelKg * share;
}

function pickAircraft(leg: FlightLeg, flownKm: number, m: Methodology, data: ReferenceData): Aircraft {
  const icao = leg.aircraft || inBand(m.defaultAircraft.value, flownKm)?.aircraft;
  const aircraft = icao ? own(data.aircraft, icao) : undefined;
  if (!aircraft) {
    throw new Error(`No fuel data for aircraft ${icao ?? '(no default band)'}`);
  }
  return aircraft;
}

function inBand<T>(bands: Band<T>[], km: number): Band<T> | undefined {
  return bands.find((band) => band.belowKm === null || km < band.belowKm);
}

/**
 * Seats on board, each counted by its seat area relative to an economy seat.
 */
function weightedSeats(aircraft: Aircraft, m: Methodology): number {
  const weights = m.cabinWeights.value[aircraft.body];
  let total = 0;
  for (const [cabin, seats] of Object.entries(aircraft.seats) as [Cabin, number][]) {
    total += seats * weights[cabin];
  }
  return total;
}

/**
 * Own-property lookup, so codes such as "constructor" never resolve to Object.prototype members.
 */
function own<T>(record: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function scale(t: Totals, k: number): Totals {
  return {
    combustion: t.combustion * k,
    production: t.production * k,
    nonCo2: t.nonCo2 * k,
    total: t.total * k,
  };
}
