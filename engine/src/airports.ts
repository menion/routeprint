import type { LatLon } from './types.js';

/** Source of the positions in coords.json. */
export const AIRPORTS_SOURCE = 'ourairports';

/** Airports as the engine needs them, from the pairs in coords.json: `{ "PRG": [lat, lon] }`. */
export function airportsFromCoords(
  coords: Record<string, [number, number]>,
): Record<string, LatLon> {
  return Object.fromEntries(
    Object.entries(coords).map(([code, [lat, lon]]) => [code, { lat, lon }]),
  );
}
