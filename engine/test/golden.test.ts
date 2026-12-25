import { describe, expect, it } from 'vitest';
import { calculate } from '../src/index.js';
import { loadMethodology, shippedData, shippedLeg } from './fixtures.js';

const m = loadMethodology('2026.1');

/** Default aircraft with its economy and business totals for a distance along the equator. */
function atGreatCircleKm(km: number): [string, number, number] {
  const kmPerDegree = 2 * Math.PI * m.earthRadiusKm.value / 360;
  const data = {
    ...shippedData,
    airports: { A: { lat: 0, lon: 0 }, B: { lat: 0, lon: km / kmPerDegree } },
  };
  const [economy, business] = (['economy', 'business'] as const).map((cabin) => {
    return calculate({ legs: [{ mode: 'flight', from: 'A', to: 'B' }], passengers: 1, cabin }, m, data);
  });
  const aircraft = economy!.trace.find((s) => s.id === 'aircraft')!.value as string;
  return [aircraft, economy!.perPassenger.total, business!.perPassenger.total];
}

// Exact outputs of methodology 2026.1 on the shipped tables. A change here changes published
// results: it needs a new methodology or data version once 2026.1 is released.
describe('golden outputs, methodology 2026.1', () => {
  it.each([
    ['PRG', 'FRA', 'economy', undefined, 83.374],
    ['PRG', 'JFK', 'economy', undefined, 617.938],
    ['PRG', 'JFK', 'premium', undefined, 926.907],
    ['PRG', 'JFK', 'business', undefined, 2471.752],
    ['PRG', 'FRA', 'business', 'A20N', 104.811],
    ['FRA', 'JFK', 'economy', 'B77W', 602.101],
    ['LHR', 'SIN', 'economy', undefined, 1080.394],
    ['LHR', 'DXB', 'economy', undefined, 569.784],
  ] as const)('%s-%s %s, aircraft %s', (from, to, cabin, aircraft, total) => {
    expect(shippedLeg(m, from, to, cabin, aircraft).perPassenger.total).toBeCloseTo(total, 3);
  });

  it.each([
    [3699, 'A320', 464, 696],
    [3701, 'B738', 508, 762],
    [4499, 'B738', 623, 934],
    [4501, 'B789', 442, 1767],
  ] as const)('at %i km flown defaults to %s', (km, aircraft, economy, business) => {
    const [type, ...totals] = atGreatCircleKm(km / m.distanceFactor.value);
    expect(type).toBe(aircraft);
    expect(totals.map((kg) => Math.round(kg))).toEqual([economy, business]);
  });

  it('steps down where the wide-body passenger share changes, at 5,500 km great-circle', () => {
    const totals = [5499, 5501].map((km) => atGreatCircleKm(km).slice(1).map((kg) => Math.round(+kg)));
    expect(totals).toEqual([[570, 2279], [516, 2066]]);
  });
});
