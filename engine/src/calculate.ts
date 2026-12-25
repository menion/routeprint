import { greatCircleKm, KM_PER_NM } from './distance.js';
import { ccdFuelKg } from './fuel.js';
import { CABINS } from './types.js';
import type {
  Aircraft,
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
  if (!Number.isInteger(trip.passengers) || trip.passengers < 1) {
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
  trace.push(
    { id: 'combustion', value: combustion, unit: 'kg CO2', sources: [m.fuelCo2.source] },
    { id: 'production', value: production, unit: 'kg CO2e', sources: [m.fuelWtt.source] },
    { id: 'nonCo2', value: perPassenger.nonCo2, unit: 'kg CO2e', sources: [m.nonCo2.source] },
    { id: 'total', value: perPassenger.total, unit: 'kg CO2e', sources: [] },
  );

  return {
    methodology: m.version,
    data: data.version,
    perPassenger,
    trip: scale(perPassenger, trip.passengers),
    range: { low: withNonCo2(m.nonCo2.low), high: withNonCo2(m.nonCo2.high) },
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
  const beyondRange = flownNm > aircraft.ccdFuelKg[aircraft.ccdFuelKg.length - 1]![0];
  const fuelKg = ltoKg + ccdKg;
  const pricedCabin = cabinOnBoard(aircraft, cabin);
  const share = paxShare(aircraft, pricedCabin, m);
  const step = (id: string, value: number | string, unit: string, sources: string[]): void => {
    trace.push({ id, leg: index, value, unit, sources });
  };

  step('greatCircle', gcKm, 'km', [m.earthRadiusKm.source]);
  step('flownDistance', flownKm, 'km', [m.distanceFactor.source]);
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
    ...(beyondRange ? { beyondRange: true } : {}),
  });
  trace.push({
    id: 'cabin',
    leg: index,
    value: pricedCabin,
    unit: '',
    sources: [aircraft.source],
    ...(pricedCabin === cabin ? {} : { fallback: true }),
  });
  step('passengerShare', share, 'fraction', [
    m.loadFactor.source,
    m.passengerShare.source,
    m.cabinWeights.source,
  ]);
  step('fuelPerPassenger', fuelKg * share, 'kg', []);
  return fuelKg * share;
}

function pickAircraft(leg: FlightLeg, flownKm: number, m: Methodology, data: ReferenceData): Aircraft {
  const icao = leg.aircraft
    ?? m.defaultAircraft.value.find((band) => band.belowKm === null || flownKm < band.belowKm)?.aircraft;
  const aircraft = icao ? own(data.aircraft, icao) : undefined;
  if (!aircraft) {
    throw new Error(`No fuel data for aircraft ${icao ?? '(no default band)'}`);
  }
  return aircraft;
}

/**
 * The requested cabin if the aircraft has it, else the nearest lower cabin it has.
 */
function cabinOnBoard(aircraft: Aircraft, cabin: Cabin): Cabin {
  const lower = CABINS.slice(0, CABINS.indexOf(cabin) + 1).reverse();
  return lower.find((c) => (aircraft.seats[c] ?? 0) > 0) ?? 'economy';
}

/**
 * Fraction of the flight's fuel carried by one passenger in the given cabin: the passenger share
 * of the fuel, divided over the occupied seats weighted by the seat area of each cabin.
 */
function paxShare(aircraft: Aircraft, cabin: Cabin, m: Methodology): number {
  const weights = m.cabinWeights.value[aircraft.body];
  let weightedSeats = 0;
  for (const [c, seats] of Object.entries(aircraft.seats) as [Cabin, number][]) {
    weightedSeats += seats * weights[c];
  }
  return m.passengerShare.value[aircraft.body] * weights[cabin]
    / (weightedSeats * m.loadFactor.value);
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
