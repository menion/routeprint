import { DATA_VERSION, METHODOLOGY_VERSION } from './versions';

/** Cabin codes in links: economy, premium economy, business, first. */
export const CABIN_CODES = ['Y', 'W', 'J', 'F'] as const;
export type CabinCode = (typeof CABIN_CODES)[number];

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

/** The planner link in its canonical form (docs/architecture.md, "Shareable links"). */
export function tripUrl(locale: string, trip: TripInput): string {
  const route = trip.isReturn
    ? [...trip.airports, ...trip.airports.slice(0, -1).reverse()]
    : trip.airports;
  const legs = route.slice(1).map((to, i) => {
    return `${route[i]}-${to}${trip.aircraft ? `:${trip.aircraft}` : ''}`;
  });
  const parameters = [
    `legs=${legs.join(',')}`,
    ...(trip.cabin === 'Y' ? [] : [`cabin=${trip.cabin}`]),
    ...(trip.passengers === 1 ? [] : [`pax=${trip.passengers}`]),
    `m=${METHODOLOGY_VERSION}`,
    `d=${DATA_VERSION}`,
  ];
  return `/${locale}/flight?${parameters.join('&')}`;
}
