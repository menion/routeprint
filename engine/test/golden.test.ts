import { describe, expect, it } from 'vitest';
import { calculate } from '../src/index.js';
import type { Cabin, Result } from '../src/index.js';
import { loadMethodology, shippedData } from './fixtures.js';

const m = loadMethodology('2026.1');

function run(from: string, to: string, cabin: Cabin, aircraft?: string): Result {
  return calculate({
    legs: [{ mode: 'flight', from, to, ...(aircraft ? { aircraft } : {}) }], passengers: 1, cabin,
  }, m, shippedData);
}

/** Default aircraft with its economy and business totals for a distance flown along the equator. */
function atFlownKm(flownKm: number): [string, number, number] {
  const kmPerDegree = 2 * Math.PI * m.earthRadiusKm.value / 360;
  const data = {
    ...shippedData,
    airports: { A: { lat: 0, lon: 0 }, B: { lat: 0, lon: flownKm / m.distanceFactor.value / kmPerDegree } },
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
    ['PRG', 'FRA', 'economy', undefined, 81.949],
    ['PRG', 'JFK', 'economy', undefined, 633.304],
    ['PRG', 'JFK', 'premium', undefined, 949.955],
    ['PRG', 'JFK', 'business', undefined, 2533.214],
    ['PRG', 'FRA', 'business', 'A20N', 103.003],
    ['FRA', 'JFK', 'economy', 'B77W', 742.476],
  ] as const)('%s-%s %s, aircraft %s', (from, to, cabin, aircraft, total) => {
    expect(run(from, to, cabin, aircraft).perPassenger.total).toBeCloseTo(total, 3);
  });

  it('steps from A320 to B789 at 3,700 km flown', () => {
    const [below, above] = [atFlownKm(3699), atFlownKm(3701)];
    expect(below[0]).toBe('A320');
    expect(above[0]).toBe('B789');
    expect([below[1], below[2], above[1], above[2]].map((kg) => Math.round(kg))).toEqual([457, 686, 333, 1334]);
  });
});
