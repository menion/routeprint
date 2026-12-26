import { greatCircleKm } from '@routeprint/engine';
import type { Result } from '@routeprint/engine';
import { calculateTrip } from './calculation';
import type { CalculationData } from './calculation';
import type { TripInput } from './trip';

export type LeverId = 'cabinY' | 'cabinW' | 'cabinJ' | 'direct' | 'stop' | 'newer' | 'typical'
  | 'return' | 'oneWay';

/** One change to a trip and what it does to the footprint. */
export interface Lever {
  id: LeverId;
  trip: TripInput;
  result: Result;
  /** Change of the footprint per passenger, 0.1 is 10% more. */
  change: number;
}

/** The newer version of the same aircraft family, where there is fuel data for both. */
const NEWER_AIRCRAFT: Record<string, string> = { A320: 'A20N', B738: 'B38M' };

/** Large connecting airports, as examples for a stop; not a claim about the flights on offer. */
export const EXAMPLE_STOPS = [
  'ADD', 'AMS', 'ATL', 'BKK', 'BOG', 'CDG', 'DEL', 'DFW', 'DOH', 'DXB', 'FRA', 'GRU', 'HKG', 'HND',
  'ICN', 'IST', 'JFK', 'JNB', 'KEF', 'LAX', 'LHR', 'MAD', 'NBO', 'ORD', 'PEK', 'PTY', 'PVG', 'SCL',
  'SEA', 'SFO', 'SIN', 'SYD', 'YVR', 'YYZ',
];
const MIN_STOP_LEG_KM = 300;
const MAX_STOP_DETOUR = 1.25;

/** Smaller changes would read as "no change". */
const MIN_CHANGE = 0.005;

/** The changes that make a difference for this trip, the largest effect first. */
export function tripLevers(
  trip: TripInput, nonCo2: number | undefined, current: Result, data: CalculationData,
): Lever[] {
  const [from, to] = [trip.airports[0]!, trip.airports.at(-1)!];
  const changes: Partial<Record<LeverId, Partial<TripInput>>> = {
    cabinY: { cabin: 'Y' },
    cabinW: { cabin: 'W' },
    // No First: its footprint is never smaller than Business.
    cabinJ: { cabin: 'J' },
    [trip.isReturn ? 'oneWay' : 'return']: { isReturn: !trip.isReturn },
  };
  if (trip.airports.length > 2) {
    // A round trip via the stop has no direct flight.
    if (from !== to) {
      changes.direct = { airports: [from, to] };
    }
  } else {
    const stop = exampleStop(from, to, data);
    if (stop) {
      changes.stop = { airports: [from, stop, to] };
    }
  }
  const newer = newerAircraft(current);
  if (newer) {
    changes.newer = { aircraft: newer };
  }
  if (trip.aircraft) {
    changes.typical = { aircraft: undefined };
  }
  return (Object.entries(changes) as [LeverId, Partial<TripInput>][])
    .map(([id, change]) => {
      const changed = { ...trip, ...change };
      const result = calculateTrip(changed, nonCo2, data);
      return {
        id, trip: changed, result,
        change: result.perPassenger.total / current.perPassenger.total - 1,
      };
    })
    .filter(({ id, result, change }) => {
      return Math.abs(change) >= MIN_CHANGE
        && !(id === 'stop' && change < 0 && isFromAssumptions(current, result))
        // A larger aircraft for the longer flight can give a premium seat much more space.
        && !(id === 'direct' && change > 0 && isOtherAircraft(result, current));
    })
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
}

/** The connecting airport with the shortest way; none where a stop would be far off the route. */
function exampleStop(from: string, to: string, data: CalculationData): string | undefined {
  const { airports } = data.reference;
  const distance = (a: string, b: string): number => {
    return greatCircleKm(airports[a]!, airports[b]!, data.methodology.earthRadiusKm.value);
  };
  const longest = distance(from, to) * MAX_STOP_DETOUR;
  return EXAMPLE_STOPS
    .filter((stop) => Object.hasOwn(airports, stop))
    .map((stop) => ({ stop, legs: [distance(from, stop), distance(stop, to)] as const }))
    .filter(({ legs: [first, second] }) => {
      return Math.min(first, second) >= MIN_STOP_LEG_KM && first + second <= longest;
    })
    .sort((a, b) => a.legs[0] + a.legs[1] - b.legs[0] - b.legs[1])[0]?.stop;
}

/**
 * True when a stop can look better only because shorter flights get another typical aircraft, or
 * because the direct flight is longer than the fuel data.
 */
function isFromAssumptions(direct: Result, connected: Result): boolean {
  return direct.trace.some((step) => step.extrapolated) || isOtherAircraft(direct, connected);
}

function isOtherAircraft(direct: Result, connected: Result): boolean {
  const type = aircraftTypes(direct)[0];
  return aircraftTypes(connected).some((other) => other !== type);
}

/** Only for one type on the whole trip, because a link holds a single one. */
function newerAircraft(result: Result): string | undefined {
  const [type, ...others] = aircraftTypes(result);
  return others.length === 0 ? NEWER_AIRCRAFT[type!] : undefined;
}

/** ICAO types of a trip, each once. */
export function aircraftTypes({ trace }: Result): string[] {
  return [...new Set(trace.filter((step) => step.id === 'aircraft').map((step) => String(step.value)))];
}
