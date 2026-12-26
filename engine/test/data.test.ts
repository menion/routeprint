import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { AIRPORTS_SOURCE, KM_PER_NM } from '../src/index.js';
import type { Parameter } from '../src/index.js';
import { loadMethodology, read, shippedTables } from './fixtures.js';

const aircraft = Object.values(shippedTables.aircraft);
const m = loadMethodology('2026.1');
const context = parse(read('methodology/2026.1/context.yaml')) as Record<string, Parameter<unknown>>;
const parameters = [...Object.entries(m).filter(([id]) => id !== 'version'), ...Object.entries(context)];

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

  it.each([['yearlyBudget', 2030], ['worldAverage', 2024]])('states the year of %s', (id, year) => {
    expect((context[id] as Parameter<unknown> & { year: number }).year).toBe(year);
  });

  it('has every source in the bibliography, with a title and a link', () => {
    const entries = JSON.parse(read('sources/bibliography.json')) as Record<string, string>[];
    const listed = entries.map((entry) => entry['id']);
    const text = read('methodology/2026.1/flight.yaml') + read('methodology/2026.1/context.yaml');
    const used = [
      AIRPORTS_SOURCE,
      ...[...text.matchAll(/\bsource: ([\w-]+)/g)].map((match) => match[1]!),
      ...aircraft.flatMap((a) => [a.source, a.seatsSource]),
    ];
    expect([...new Set(used)].filter((id) => !listed.includes(id))).toEqual([]);
    expect(new Set(listed).size).toBe(listed.length);
    entries.forEach((entry) => {
      expect(entry['title-short']).toMatch(/\S/);
      expect(entry['URL']).toMatch(/^https:\/\//);
    });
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

  it.each([
    ['defaultAircraft', m.defaultAircraft.value],
    ['passengerShare narrow', m.passengerShare.value.narrow],
    ['passengerShare wide', m.passengerShare.value.wide],
  ])('%s has ascending bands, the open band last', (_, bands) => {
    const bounds = bands.map((band) => band.belowKm ?? Infinity);
    expect(bounds.at(-1)).toBe(Infinity);
    bounds.slice(1).forEach((bound, i) => expect(bound).toBeGreaterThan(bounds[i]!));
  });

  it('has fuel tables for every default aircraft, built at the methodology load factor', () => {
    m.defaultAircraft.value.forEach((b) => expect(shippedTables.aircraft).toHaveProperty(b.aircraft));
    expect(shippedTables.passengerLoadFactor).toBe(m.loadFactor.value);
  });

  it('keeps every closed default band inside its aircraft\'s simulated range', () => {
    for (const band of m.defaultAircraft.value.filter((b) => b.belowKm !== null)) {
      const table = aircraft.find((a) => a.icao === band.aircraft)!.ccdFuelKg;
      expect(band.belowKm! / KM_PER_NM).toBeLessThanOrEqual(table.at(-1)![0]);
    }
  });

  it('simulates the open default band up to the 12,038 km flown stated in A9', () => {
    const open = m.defaultAircraft.value.at(-1)!;
    expect(shippedTables.aircraft[open.aircraft]!.ccdFuelKg.at(-1)![0] * KM_PER_NM).toBeCloseTo(12038, 0);
  });
});
