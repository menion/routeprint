/** Cabin classes, in the order of the IATA RP 1726 seat-area weights. */
export type Cabin = 'economy' | 'premium' | 'business' | 'first';

export const CABINS: readonly Cabin[] = ['economy', 'premium', 'business', 'first'];

export interface LatLon {
  lat: number;
  lon: number;
}

export interface FlightLeg {
  mode: 'flight';
  /** IATA airport code. */
  from: string;
  to: string;
  /** ICAO aircraft type designator, e.g. "B789"; omitted means the default for the distance band. */
  aircraft?: string;
}

export type Leg = FlightLeg;

export interface Trip {
  legs: Leg[];
  passengers: number;
  cabin: Cabin;
}

/** One cited parameter of a methodology version. */
export interface Parameter<T = number> {
  value: T;
  unit: string;
  source: string;
  /** Why this value, in one line. */
  rationale: string;
  ref?: string;
}

/** Another published or possible value of a parameter. */
export interface Alternative {
  value: number;
  label: string;
  source: string;
}

/** Applies to distances below belowKm; the first match counts, null means no upper bound. */
export type Band<T> = T & { belowKm: number | null };

export interface Methodology {
  version: string;
  fuelCo2: Parameter;
  fuelWtt: Parameter;
  earthRadiusKm: Parameter;
  distanceFactor: Parameter & { alternatives: Alternative[] };
  /** The lowest and highest alternatives give the result's range. */
  nonCo2: Parameter & { alternatives: Alternative[] };
  loadFactor: Parameter;
  /** Passengers' part of the payload mass (the rest is belly cargo), by great-circle distance. */
  passengerShare: Parameter<Record<BodyType, Band<{ share: number }>[]>>;
  cabinWeights: Parameter<Record<BodyType, Record<Cabin, number>>>;
  /** Default aircraft by flown distance. */
  defaultAircraft: Parameter<Band<{ aircraft: string }>[]>;
}

export type BodyType = 'narrow' | 'wide';

/** Simulated fuel burn for one aircraft type, plus its cabin layout. */
export interface Aircraft {
  icao: string;
  name: string;
  body: BodyType;
  /** Fuel for one landing and take-off cycle, kg. */
  ltoFuelKg: number;
  /** Climb, cruise and descent fuel by flown stage length: [nautical miles, kg], ascending. */
  ccdFuelKg: [number, number][];
  seats: Partial<Record<Cabin, number>>;
  seatsSource: string;
  /** Source of the fuel figures. */
  source: string;
}

export interface ReferenceData {
  version: string;
  airports: Record<string, LatLon>;
  airportsSource: string;
  aircraft: Record<string, Aircraft>;
}

/** One explainable step: what was computed, its value and where the inputs come from. */
export interface TraceStep {
  /** Stable id; the label of the step is the message `step.<id>`. */
  id: string;
  leg?: number;
  value: number | string;
  unit: string;
  /** What the distance, fuel or CO2 was multiplied by, for steps that are one multiplication. */
  factor?: number;
  /** Source ids of the parameters or data used. */
  sources: string[];
  /** True when a documented default replaced a missing input. */
  fallback?: boolean;
  /** True when the aircraft's reference layout has no seats of this cabin. */
  notInLayout?: boolean;
  /** True when the distance is outside the aircraft's fuel table, at either end. */
  extrapolated?: boolean;
}

export interface Totals {
  combustion: number;
  production: number;
  nonCo2: number;
  total: number;
}

export interface Result {
  methodology: string;
  data: string;
  /** kg CO2e per passenger, by scope layer. */
  perPassenger: Totals;
  /** kg CO2e for all passengers. */
  trip: Totals;
  /** Per-passenger total at the low (CO2 only) and high non-CO2 settings. */
  range: { low: number; high: number };
  trace: TraceStep[];
}
