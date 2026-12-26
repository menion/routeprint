import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parse } from 'yaml';
import { budgetDate, budgetDays } from '../src/budget';
import { calculateTrip, loadCalculationData, nonCo2Values } from '../src/calculation';
import { formatMass, formatMassRange } from '../src/format';
import { parseTripLink, tripUrl } from '../src/trip';
import type { TripInput } from '../src/trip';
import { DATA_VERSION, METHODOLOGY_VERSION } from '../src/versions';

const oneWay: TripInput = {
  airports: ['PRG', 'JFK'], isReturn: false, cabin: 'Y', passengers: 1, aircraft: undefined,
};
const versions = `m=${METHODOLOGY_VERSION}&d=${DATA_VERSION}`;

function file(path: string): string {
  return readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
}

describe('trip links', () => {
  it.each<[string, TripInput, number | undefined]>([
    ['one way', oneWay, undefined],
    ['a return', { ...oneWay, isReturn: true, cabin: 'J', passengers: 2 }, 3],
    ['a stop', { ...oneWay, airports: ['PRG', 'FRA', 'JFK'], aircraft: 'B789' }, 1],
    ['a return with a stop', { ...oneWay, airports: ['PRG', 'FRA', 'JFK'], isReturn: true }, undefined],
  ])('reads back %s', (_, trip, nonCo2) => {
    const url = tripUrl('en', trip, { nonCo2 });
    expect(parseTripLink(url.slice(url.indexOf('?')))).toEqual({
      trip, nonCo2, methodology: METHODOLOGY_VERSION, data: DATA_VERSION, isValid: true,
    });
  });

  it('accepts lower case and uses the current versions when a link has none', () => {
    const link = parseTripLink('?legs=prg-jfk&cabin=j&utm_source=x');
    expect(link.isValid).toBe(true);
    expect(tripUrl('en', link.trip)).toBe(`/en/flight?legs=PRG-JFK&cabin=J&${versions}`);
  });

  it('keeps the versions of a link', () => {
    expect(parseTripLink('?legs=PRG-JFK&m=2031.2&d=2031.5'))
      .toMatchObject({ methodology: '2031.2', data: '2031.5', isValid: true });
  });

  it('has no trip and no complaint without parameters', () => {
    expect(parseTripLink('')).toMatchObject({ trip: { airports: [] }, isValid: true });
  });

  it.each([
    'legs=PRG', 'legs=PRG-PRG', 'legs=PRG-JFK,LHR-CDG', 'legs=PRG-FRA,FRA-JFK,JFK-LAX',
    'legs=constructor', 'legs=',
  ])('does not guess a trip from %s', (search) => {
    expect(parseTripLink(`?${search}`)).toMatchObject({ trip: { airports: [] }, isValid: false });
  });

  it.each([
    'cabin=X', 'pax=0', 'pax=1.5', 'pax=99', 'pax=abc', 'cabin=', 'pax=1&pax=2', 'nonco2=',
  ])('keeps the trip but reports %s', (extra) => {
    expect(parseTripLink(`?legs=PRG-JFK&${extra}`))
      .toMatchObject({ trip: { airports: ['PRG', 'JFK'], cabin: 'Y', passengers: 1 }, isValid: false });
  });
});

describe('damaged links', () => {
  it.each(['PRG-FRA:XXXX,FRA-JFK:XXXX', 'PRG-FRA:A320,FRA-JFK:B789'])(
    'keeps the airports but not the aircraft of %s', (legs) => {
      expect(parseTripLink(`?legs=${legs}&cabin=J`)).toMatchObject({
        trip: { airports: ['PRG', 'FRA', 'JFK'], cabin: 'J', aircraft: undefined }, isValid: false,
      });
    },
  );

  it('keeps cabin and passengers when the route cannot be read', () => {
    expect(parseTripLink('?legs=PRG&cabin=J&pax=2'))
      .toMatchObject({ trip: { airports: [], cabin: 'J', passengers: 2 }, isValid: false });
  });

  it('takes nothing but a version from the version parameters', () => {
    expect(parseTripLink('?legs=PRG-JFK&m=call%20this%20number&d=2026.1.'))
      .toMatchObject({ methodology: '?', data: '?' });
  });
});

describe('numbers for reading', () => {
  it.each([
    [617.938, '620 kg'], [83.374, '83 kg'], [995, '1 t'], [994, '990 kg'], [2471.75, '2.5 t'],
    [12345, '12 t'],
  ])('writes %d kg as %s', (kg, text) => {
    expect(formatMass(kg, 'en')).toBe(text);
  });

  it('writes a range in the unit of its upper end', () => {
    expect(formatMassRange(420, 1080, 'en')).toBe('0.42 – 1.1 t');
    expect(formatMassRange(53.2, 125, 'en')).toBe('53 – 130 kg');
  });

  it('turns a footprint into days and a date of the budget year', () => {
    expect(budgetDays(1700, 1700, 2030)).toBe(365);
    expect(budgetDays(0.1, 1700, 2030)).toBe(1);
    expect(budgetDate(1, 2030, 'en-GB')).toBe('1 January');
    expect(budgetDate(365, 2030, 'en-GB')).toBe('31 December');
  });
});

describe('calculation in the page', () => {
  afterEach(() => vi.unstubAllGlobals());

  async function load() {
    vi.stubGlobal('fetch', async (path: string) => Response.json(path.startsWith('/data/methodology')
      ? {
          flight: parse(file(`methodology/${METHODOLOGY_VERSION}/flight.yaml`)),
          context: parse(file(`methodology/${METHODOLOGY_VERSION}/context.yaml`)),
        }
      : JSON.parse(file(`web/public${path}`))));
    return loadCalculationData(METHODOLOGY_VERSION, DATA_VERSION);
  }

  it('gives the engine\'s locked result for Prague to New York', async () => {
    const data = await load();
    expect(calculateTrip(oneWay, undefined, data).perPassenger.total).toBeCloseTo(617.938, 3);
    expect(calculateTrip({ ...oneWay, isReturn: true, passengers: 2 }, undefined, data).trip.total)
      .toBeCloseTo(4 * 617.938, 1);
  });

  it('changes the total but not the range with the non-CO2 choice, and cites its source', async () => {
    const data = await load();
    const { low, high } = nonCo2Values(data.methodology);
    const recommended = calculateTrip(oneWay, undefined, data);
    const highest = calculateTrip(oneWay, high, data);
    expect(calculateTrip(oneWay, low, data).perPassenger.total).toBeCloseTo(recommended.range.low, 9);
    expect(highest.perPassenger.total).toBeCloseTo(recommended.range.high, 9);
    expect(highest.range).toEqual(recommended.range);
    expect(highest.trace.find((step) => step.id === 'nonCo2')!.sources).toEqual(['lee-2021']);
  });

  it('has a label for every step of the trace', async () => {
    const texts = JSON.parse(file('web/src/i18n/en.json')) as Record<string, string>;
    const ids = calculateTrip(oneWay, undefined, await load()).trace.map((step) => `step.${step.id}`);
    expect(ids.filter((id) => !(id in texts))).toEqual([]);
  });
});
