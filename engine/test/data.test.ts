import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KM_PER_NM } from '../src/index.js';
import type { Aircraft } from '../src/index.js';
import { loadMethodology } from './fixtures.js';

const aircraft = Object.values(JSON.parse(
  readFileSync(new URL('../../data/aircraft.json', import.meta.url), 'utf8'),
).aircraft as Record<string, Aircraft>);
const m = loadMethodology('2026.1');

describe('reference data and methodology invariants', () => {
  it.each(aircraft.map((a) => [a.icao, a] as const))('%s has a usable fuel table and seats', (_, a) => {
    expect(a.ltoFuelKg).toBeGreaterThan(0);
    expect(a.ccdFuelKg.length).toBeGreaterThanOrEqual(2);
    a.ccdFuelKg.slice(1).forEach(([nm, kg], i) => {
      expect(nm).toBeGreaterThan(a.ccdFuelKg[i]![0]);
      expect(kg).toBeGreaterThan(a.ccdFuelKg[i]![1]);
    });
    expect(Object.values(a.seats).reduce((sum, n) => sum + n, 0)).toBeGreaterThan(0);
  });

  it('has ascending default bands, the open band last, each aircraft in the data', () => {
    const bands = m.defaultAircraft.value;
    expect(bands.at(-1)!.belowKm).toBeNull();
    bands.slice(0, -1).forEach((band, i) => {
      expect(band.belowKm).not.toBeNull();
      expect(band.belowKm!).toBeGreaterThan(i > 0 ? bands[i - 1]!.belowKm! : 0);
    });
    const icaos = aircraft.map((a) => a.icao);
    bands.forEach((band) => expect(icaos).toContain(band.aircraft));
  });

  it('keeps every closed default band inside its aircraft\'s simulated range', () => {
    for (const band of m.defaultAircraft.value.filter((b) => b.belowKm !== null)) {
      const table = aircraft.find((a) => a.icao === band.aircraft)!.ccdFuelKg;
      expect(band.belowKm! / KM_PER_NM).toBeLessThanOrEqual(table.at(-1)![0]);
    }
  });
});
