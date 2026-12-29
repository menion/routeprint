import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ccdFuelKg, KM_PER_NM } from '../src/index.js';
import type { Cabin } from '../src/index.js';
import { loadMethodology, shippedLeg, shippedTables } from './fixtures.js';

interface TimFigures {
  typical: ({ route: string; excluded?: string; medium?: boolean } & Partial<Record<Cabin, number>>)[];
  nonstop: { route: string; flight: string; economy: number }[];
  fuelTest: { flights: {
    flight: string; aircraft: string; flownKm: number; economy: number;
    loadFactor: number; cargoShare: number; weightedSeats: number;
  }[] };
}

const m = loadMethodology('2026.1');
const tim = JSON.parse(
  readFileSync(new URL('./tim-2.0.0.json', import.meta.url), 'utf8'),
) as TimFigures;

/** Relative difference of the engine's well-to-wake result (no non-CO2) from a TIM figure. */
function difference(route: string, cabin: Cabin, figure: number): number {
  const [from, to] = route.split('-') as [string, string];
  const r = shippedLeg(m, from, to, cabin);
  return (r.perPassenger.combustion + r.perPassenger.production) / figure - 1;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

// A regression guard on the present agreement, not an accuracy claim. The default aircraft bands
// were chosen by comparison with TIM, and the load factor is its default; seats and fuel are not.
describe('comparison with Google TIM 2.0.0', () => {
  const compared = tim.typical.filter((t) => !t.excluded && !t.medium);
  const medium = tim.typical.filter((t) => t.medium);

  it.each(['economy', 'premium', 'business'] as const)('long-haul %s: median within 10 percent, routes within 25', (cabin) => {
    const differences = compared.map((t) => difference(t.route, cabin, t[cabin]!));
    expect(Math.abs(median(differences))).toBeLessThan(0.1);
    differences.forEach((d) => expect(Math.abs(d)).toBeLessThan(0.25));
  });

  it.each(medium)('B737-800 default band $route: within 25 %', (t) => {
    (['economy', 'business'] as const).forEach((cabin) => {
      expect(Math.abs(difference(t.route, cabin, t[cabin]!))).toBeLessThan(0.25);
    });
  });

  it.each(tim.nonstop)('short-haul $route $flight: within 25 %', ({ route, economy }) => {
    expect(Math.abs(difference(route, 'economy', economy))).toBeLessThan(0.25);
  });

  // TIM's fuel for the whole flight, worked back from its figure per economy passenger.
  it.each(tim.fuelTest.flights)('fuel of $flight on $aircraft: within 15 %', (f) => {
    const wtw = m.fuelCo2.value + m.fuelWtt.value;
    const timFuel = f.economy * f.loadFactor * f.weightedSeats / ((1 - f.cargoShare) * wtw);
    const aircraft = shippedTables.aircraft[f.aircraft]!;
    const fuel = aircraft.ltoFuelKg + ccdFuelKg(aircraft, f.flownKm / KM_PER_NM);
    expect(Math.abs(fuel / timFuel - 1)).toBeLessThan(0.15);
  });
});
