import type { Aircraft } from './types.js';

/**
 * Climb, cruise and descent fuel for a flown stage length, linearly interpolated between the
 * table's distance bands and extrapolated from the two nearest bands outside the table.
 */
export function ccdFuelKg(aircraft: Aircraft, distanceNm: number): number {
  const table = aircraft.ccdFuelKg;
  if (table.length < 2) {
    throw new Error(`Aircraft ${aircraft.icao} needs at least two CCD bands`);
  }
  let i = 1;
  while (i < table.length - 1 && distanceNm > table[i]![0]) {
    i++;
  }
  const [x0, y0] = table[i - 1]!;
  const [x1, y1] = table[i]!;
  return Math.max(0, y0 + (y1 - y0) * (distanceNm - x0) / (x1 - x0));
}
