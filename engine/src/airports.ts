import type { LatLon } from './types.js';

/** Airports as the engine needs them, from the pairs in coords.json: `{ "PRG": [lat, lon] }`. */
export function airportsFromCoords(
  coords: Record<string, [number, number]>,
): Record<string, LatLon> {
  return Object.fromEntries(
    Object.entries(coords).map(([code, [lat, lon]]) => [code, { lat, lon }]),
  );
}
