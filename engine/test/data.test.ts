import { describe, expect, it } from 'vitest';
import { KM_PER_NM } from '../src/index.js';
import type { Parameter } from '../src/index.js';
import { loadMethodology, shippedAircraft } from './fixtures.js';

const aircraft = Object.values(shippedAircraft);
const m = loadMethodology('2026.1');
const parameters = Object.entries(m).filter(([id]) => id !== 'version');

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

  it.each(parameters)('%s has a value, unit, source and rationale', (_, p) => {
    const { value, unit, source, rationale } = p as Parameter<unknown>;
    expect(value).toBeDefined();
    [unit, source, rationale].forEach((text) => expect(text).toMatch(/\S/));
  });

  it.each([
    ['nonCo2', m.nonCo2], ['distanceFactor', m.distanceFactor],
  ] as const)('%s has cited alternatives', (_, p) => {
    expect(p.alternatives.length).toBeGreaterThan(0);
    p.alternatives.forEach(({ value, label, source }) => {
      expect(value).toBeGreaterThan(0);
      [label, source].forEach((text) => expect(text).toMatch(/\S/));
    });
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

  it('simulates the open default band up to the 12,038 km flown stated in A9', () => {
    const open = m.defaultAircraft.value.at(-1)!;
    expect(shippedAircraft[open.aircraft]!.ccdFuelKg.at(-1)![0] * KM_PER_NM).toBeCloseTo(12038, 0);
  });
});
