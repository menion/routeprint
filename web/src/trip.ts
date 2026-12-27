import { DATA_VERSION, METHODOLOGY_VERSION } from './versions';

/** Cabin codes in links: economy, premium economy, business, first. */
export const CABIN_CODES = ['Y', 'W', 'J', 'F'] as const;
export type CabinCode = (typeof CABIN_CODES)[number];

export const MAX_PASSENGERS = 9;

/** Names to show for the types in aircraft.json; the names in that file are the fuel model's. */
export const AIRCRAFT_NAMES: Record<string, string> = {
  A320: 'Airbus A320',
  A20N: 'Airbus A320neo',
  A333: 'Airbus A330-300',
  A359: 'Airbus A350-900',
  B738: 'Boeing 737-800',
  B38M: 'Boeing 737 MAX 8',
  B77W: 'Boeing 777-300ER',
  B789: 'Boeing 787-9',
};

export interface TripInput {
  /** IATA codes in travel order: from, an optional stop, to. */
  airports: string[];
  isReturn: boolean;
  cabin: CabinCode;
  passengers: number;
  /** ICAO type for every flight; omitted means the default for the distance. */
  aircraft?: string | undefined;
}

/** Flights of a trip in travel order, as pairs of IATA codes. */
export function tripLegs({ airports, isReturn }: TripInput): [string, string][] {
  const route = isReturn ? [...airports, ...airports.slice(0, -1).reverse()] : airports;
  return route.slice(1).map((to, i) => [route[i]!, to]);
}

/** The flights of a trip as in links: "PRG-FRA:B789,FRA-JFK:B789". */
export function legsText(trip: TripInput): string {
  return tripLegs(trip).map(([from, to]) => {
    return `${from}-${to}${trip.aircraft ? `:${trip.aircraft}` : ''}`;
  }).join(',');
}

interface LinkOptions {
  /** Non-CO2 multiplier; omitted means the methodology's default. */
  nonCo2?: number | undefined;
  methodology?: string;
  data?: string;
}

/** The planner link in its canonical form (docs/architecture.md, "Shareable links"). */
export function tripUrl(
  locale: string,
  trip: TripInput,
  { nonCo2, methodology = METHODOLOGY_VERSION, data = DATA_VERSION }: LinkOptions = {},
): string {
  const parameters = [
    `legs=${legsText(trip)}`,
    ...(trip.cabin === 'Y' ? [] : [`cabin=${trip.cabin}`]),
    ...(trip.passengers === 1 ? [] : [`pax=${trip.passengers}`]),
    ...(nonCo2 === undefined ? [] : [`nonco2=${nonCo2}`]),
    `m=${methodology}`,
    `d=${data}`,
  ];
  return `/${locale}/flight?${parameters.join('&')}`;
}

export interface TripLink {
  /** What could be read; no airports when the link has no trip. */
  trip: TripInput;
  nonCo2: number | undefined;
  methodology: string;
  data: string;
  /** False when a part of the link was dropped, so the trip may not be what the sender meant. */
  isValid: boolean;
}

const LINK_PARAMETERS = ['legs', 'cabin', 'pax', 'nonco2', 'm', 'd'];

/** Reads a planner link; airports and the non-CO2 value still have to be checked in the data. */
export function parseTripLink(search: string): TripLink {
  const parameters = new URLSearchParams(search);
  const read = (name: string, fallback: string): string => {
    return parameters.get(name)?.trim().toUpperCase() || fallback;
  };
  // Versions are shown on the page, so nothing but a version may come from the link.
  const readVersion = (name: string, fallback: string): string => {
    const version = read(name, fallback);
    return /^\d{4}\.\d{1,2}$/.test(version) ? version : '?';
  };
  const isUnambiguous = LINK_PARAMETERS.every((name) => {
    const values = parameters.getAll(name);
    return values.length === 0 || (values.length === 1 && values[0]!.trim() !== '');
  });
  const legs = read('legs', '');
  const route = legs ? parseLegs(legs) : undefined;
  const cabin = CABIN_CODES.find((code) => code === read('cabin', 'Y'));
  const passengers = Number(read('pax', '1'));
  const isPassengers = Number.isInteger(passengers) && passengers >= 1 && passengers <= MAX_PASSENGERS;
  return {
    trip: {
      airports: route?.airports ?? [],
      isReturn: route?.isReturn ?? false,
      cabin: cabin ?? 'Y',
      passengers: isPassengers ? passengers : 1,
      aircraft: route?.aircraft,
    },
    nonCo2: parameters.has('nonco2') ? Number(read('nonco2', 'missing')) : undefined,
    methodology: readVersion('m', METHODOLOGY_VERSION),
    data: readVersion('d', DATA_VERSION),
    isValid: isUnambiguous && (!legs || route?.isAircraftKnown === true)
      && cabin !== undefined && isPassengers,
  };
}

interface Route extends Pick<TripInput, 'airports' | 'isReturn' | 'aircraft'> {
  /** False when the flights name an unknown or not the same aircraft, which is then left out. */
  isAircraftKnown: boolean;
}

/** Undefined for flights the trip form cannot express, such as two trips in one link. */
function parseLegs(text: string): Route | undefined {
  const legs = text.split(',').map((leg) => /^([A-Z]{3})-([A-Z]{3})(?::(.*))?$/.exec(leg));
  if (legs.some((leg) => !leg || leg[1] === leg[2])) {
    return undefined;
  }
  const [first, ...rest] = legs.map((leg) => [leg![1]!, leg![2]!]);
  const route = [...first!, ...rest.map(([, to]) => to!)];
  const isReturn = legs.length % 2 === 0 && route.join() === [...route].reverse().join();
  const airports = isReturn ? route.slice(0, legs.length / 2 + 1) : route;
  const isConnected = rest.every(([from], i) => from === route[i + 1]);
  if (!isConnected || airports.length > 3) {
    return undefined;
  }
  const aircraft = legs[0]![3];
  const isAircraftKnown = legs.every((leg) => leg![3] === aircraft)
    && (aircraft === undefined || Object.hasOwn(AIRCRAFT_NAMES, aircraft));
  return { airports, isReturn, aircraft: isAircraftKnown ? aircraft : undefined, isAircraftKnown };
}
