import { CABIN_CODES, legsText, parseTripLink } from './trip';
import type { CabinCode, TripInput } from './trip';

/** A flight someone keeps in "My flights"; a return trip is two of them, each with its own date. */
export interface Flight {
  /** From, an optional stop and to, as in links: "PRG-FRA,FRA-JFK". */
  legs: string;
  cabin: CabinCode;
  /** Local date of departure: "2026-05-12". */
  date: string;
}

export const FIRST_DATE = '1950-01-01';
export const LAST_DATE = '2099-12-31';

const STORAGE_KEY = 'flights';
/** Marks an exported file; the version changes when older code could no longer read it. */
const FORMAT = 'routeprint-flights';
const FORMAT_VERSION = 1;

/** One flight or two, with the same aircraft or none. */
const LEGS = /^[A-Z]{3}-[A-Z]{3}(:[A-Z0-9]{2,4})?(?:,[A-Z]{3}-[A-Z]{3}\1)?$/;

/** The flights of a trip for one person: the way there and, for a return, the way back. */
export function toFlights(trip: TripInput, dates: string[]): Flight[] {
  const wayThere = { ...trip, isReturn: false };
  const ways = trip.isReturn
    ? [wayThere, { ...wayThere, airports: [...trip.airports].reverse() }] : [wayThere];
  return ways.map((way, i) => ({ legs: legsText(way), cabin: trip.cabin, date: dates[i]! }));
}

/** The trip to calculate; undefined when this version of the site cannot read the flight. */
export function tripOf({ legs, cabin }: Flight): TripInput | undefined {
  const { trip, isValid } = parseTripLink(new URLSearchParams({ legs, cabin }).toString());
  return isValid && trip.airports.length > 0 ? trip : undefined;
}

/** The same flight on the same day has the same key, so it is kept only once. */
export function flightKey({ date, legs, cabin }: Flight): string {
  return `${date} ${legs} ${cabin}`;
}

/** Whether the flights make a trip; an aircraft this version does not know is fine. */
function isRoute(legs: string): boolean {
  return LEGS.test(legs)
    && parseTripLink(new URLSearchParams({ legs }).toString()).trip.airports.length > 0;
}

function isDate(text: string): boolean {
  const time = Date.parse(`${text}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(`${text}T`)
    && text >= FIRST_DATE && text <= LAST_DATE;
}

function toFlight(value: unknown): Flight | undefined {
  const { legs, cabin, date } = (value ?? {}) as Record<string, unknown>;
  const code = CABIN_CODES.find((known) => known === cabin);
  return typeof legs === 'string' && isRoute(legs) && code && typeof date === 'string' && isDate(date)
    ? { legs, cabin: code, date } : undefined;
}

/** Newest first, without repeated flights. */
export function mergeFlights(...lists: Flight[][]): Flight[] {
  const byKey = new Map(lists.flat().map((flight) => [flightKey(flight), flight]));
  return [...byKey.values()].sort((a, b) => flightKey(a) < flightKey(b) ? 1 : -1);
}

/** The text of an exported file, which is also what the browser stores. */
export function serializeFlights(flights: Flight[]): string {
  return `${JSON.stringify({ format: FORMAT, version: FORMAT_VERSION, flights }, null, 2)}\n`;
}

/** Reads an exported file; throws when it is something else or from a newer version. */
export function parseFlights(text: string): { flights: Flight[]; unreadable: number } {
  const file = JSON.parse(text) as { format?: unknown; version?: unknown; flights?: unknown } | null;
  if (file?.format !== FORMAT || file.version !== FORMAT_VERSION || !Array.isArray(file.flights)) {
    throw new Error('Not a list of flights');
  }
  const flights = file.flights.map(toFlight).filter((flight) => flight !== undefined);
  return { flights: mergeFlights(flights), unreadable: file.flights.length - flights.length };
}

/** Undefined when the browser gives no storage or it holds something this version cannot read. */
export function loadFlights(): Flight[] | undefined {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    if (text === null) {
      return [];
    }
    const { flights, unreadable } = parseFlights(text);
    return unreadable === 0 ? flights : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Changes the stored flights and returns them. Reads them again first, another tab may have changed
 * them. Undefined when they could not be read or stored; nothing is changed then.
 */
export function changeFlights(change: (flights: Flight[]) => Flight[]): Flight[] | undefined {
  const flights = loadFlights();
  if (!flights) {
    return undefined;
  }
  const changed = mergeFlights(change(flights));
  try {
    localStorage.setItem(STORAGE_KEY, serializeFlights(changed));
    return changed;
  } catch {
    return undefined;
  }
}
