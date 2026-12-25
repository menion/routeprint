import type { LatLon } from './types.js';

export const KM_PER_NM = 1.852;

/**
 * Great-circle distance by the haversine formula on a sphere of the given radius.
 */
export function greatCircleKm(a: LatLon, b: LatLon, radiusKm: number): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * radiusKm * Math.asin(Math.min(1, Math.sqrt(h)));
}
