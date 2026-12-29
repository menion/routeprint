import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parse } from 'yaml';
import { EXAMPLE_TRIPS } from '../src/aboutCharts';
import { hotBath } from '../src/analogy';
import { budgetDate, budgetDays, budgetUse } from '../src/budget';
import { calculateTrip, estimateNotes, loadCalculationData, nonCo2Values } from '../src/calculation';
import {
  dailyDuration, dateFormatter, formatChange, formatMass, formatMassRange,
} from '../src/format';
import { LOCALES } from '../src/i18n/locales';
import { EXAMPLE_STOPS, tripLevers } from '../src/levers';
import { wrap } from '../src/picture';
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

describe('picture of a trip', () => {
  const widthOf = (line: string) => line.length;

  it('breaks a text into lines within the limit', () => {
    expect(wrap('This trip uses your climate budget', 14, widthOf))
      .toEqual(['This trip uses', 'your climate', 'budget']);
  });

  it('keeps a long word whole and a number with its unit', () => {
    expect(wrap('Klimabudgets für 1,2\u00a0t', 9, widthOf)).toEqual(['Klimabudgets', 'für 1,2\u00a0t']);
  });
});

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
    [617.938, '620\u00a0kg'], [83.374, '83\u00a0kg'], [995, '1\u00a0t'], [994, '990\u00a0kg'], [2471.75, '2.5\u00a0t'],
    [12345, '12\u00a0t'],
  ])('writes %d kg as %s', (kg, text) => {
    expect(formatMass(kg, 'en')).toBe(text);
  });

  it('writes a range in the unit of its upper end', () => {
    expect(formatMassRange(420, 1080, 'en')).toBe('0.42–1.1\u00a0t');
    expect(formatMassRange(420, 1080, 'cs')).toBe('0,42–1,1\u00a0t');
    expect(formatMassRange(53.2, 125, 'en')).toBe('53–130\u00a0kg');
  });

  it('writes a range in browsers without formatRange', () => {
    vi.spyOn(Intl, 'NumberFormat').mockImplementation(function (locale) {
      return { format: (value: number) => value.toLocaleString(locale) } as Intl.NumberFormat;
    });
    expect(formatMassRange(420, 1080, 'cs')).toBe('0,42–1,1\u00a0t');
  });

  it('writes a change with its sign, rounded once', () => {
    expect([3, 2.963, 0.0948, 0.0447, -0.148, -0.5].map((change) => formatChange(change, 'en')))
      .toEqual(['+300%', '+300%', '+9%', '+4%', '−15%', '−50%']);
  });

  it('turns a footprint into days and a date of the budget year', () => {
    expect([170, 1690, 1700, 1780, 1790].map((kg) => budgetUse(kg, { value: 1700, year: 2030 }).id))
      .toEqual(['until', 'until', 'wholeBudget', 'wholeBudget', 'manyBudgets']);
    expect(budgetDays(1700, 1700, 2030)).toBe(365);
    expect(budgetDays(0.1, 1700, 2030)).toBe(1);
    expect(budgetDate(1, 2030, 'en-GB')).toBe('1 January');
    expect(budgetDate(365, 2030, 'en-GB')).toBe('31 December');
    expect(budgetDate(1, 2030, 'fr')).toBe('1er janvier');
    expect(budgetDate(11, 2030, 'fr')).toBe('11 janvier');
    expect(budgetDate(1, 2030, 'pt-br')).toBe('1º de janeiro');
    expect(dateFormatter('fr', { dateStyle: 'medium' })(new Date('2026-04-01'))).toBe('1er avr. 2026');
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function load() {
  vi.stubGlobal('fetch', async (path: string) => Response.json(path.startsWith('/data/methodology')
    ? {
        flight: parse(file(`methodology/${METHODOLOGY_VERSION}/flight.yaml`)),
        context: parse(file(`methodology/${METHODOLOGY_VERSION}/context.yaml`)),
      }
    : JSON.parse(file(`web/public${path}`))));
  return loadCalculationData(METHODOLOGY_VERSION, DATA_VERSION);
}

describe('calculation in the page', () => {
  it('gives the footprints of the example trips on the About page', async () => {
    const data = await load();
    EXAMPLE_TRIPS.forEach(({ id, trip, kg }) => {
      expect(Math.round(calculateTrip(trip, undefined, data).perPassenger.total), id).toBe(kg);
    });
  });

  it.each(Object.keys(LOCALES))('has the values written on the About page: %s', async (locale) => {
    const { yearlyBudget, worldAverage } = await load();
    const text = file(`content/${locale}/about.md`).replaceAll('&nbsp;', '\u00a0');
    const [, longTrip, businessTrip] = EXAMPLE_TRIPS;
    [longTrip.kg, businessTrip.kg, yearlyBudget.value, worldAverage.value].forEach((kg) => {
      expect(text).toContain(formatMass(kg, locale));
    });
    expect(text).toContain(String(yearlyBudget.year));
  });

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

  it('explains a footprint with kilometers in an SUV and hot baths', async () => {
    const data = await load();
    const { averageSuv, bathWater, boilerEfficiency, naturalGas } = data;
    // 0.19109 kg for each kilometer from driving, 2.075 kg for each liter of gasoline.
    expect(averageSuv.litersPer100Km).toBeCloseTo(0.19109 / 2.075 * 100, 1);
    expect([bathWater.value, boilerEfficiency.value, naturalGas.value]).toEqual([73, 0.73, 0.21252]);
    expect(hotBath(data).kWh).toBeCloseTo(2.373, 3);
    expect(hotBath(data).kg).toBeCloseTo(0.691, 3);
  });

  it('says how long one bath a day takes, in the grammar of the language', () => {
    expect(dailyDuration(1, 'en')).toBe('1\u00a0day');
    expect(dailyDuration(76, 'en')).toBe('76\u00a0days');
    expect(dailyDuration(230, 'en')).toBe('8\u00a0months');
    expect(dailyDuration(1788, 'en')).toBe('4.9\u00a0years');
    expect(dailyDuration(76, 'cs')).toBe('76\u00a0dnů');
    expect(dailyDuration(230, 'cs')).toBe('8\u00a0měsíců');
    expect(dailyDuration(1788, 'cs')).toBe('4,9\u00a0roku');
  });

  it('has a label for every step of the trace', async () => {
    const texts = JSON.parse(file('web/src/i18n/en.json')) as Record<string, string>;
    const ids = calculateTrip(oneWay, undefined, await load()).trace.map((step) => `step.${step.id}`);
    expect(ids.filter((id) => !(id in texts))).toEqual([]);
  });
});

describe('what changes the result', () => {
  async function leversOf(change: Partial<TripInput>, nonCo2?: number) {
    const data = await load();
    const trip = { ...oneWay, ...change };
    const levers = tripLevers(trip, nonCo2, calculateTrip(trip, nonCo2, data), data);
    return Object.fromEntries(levers.map((lever) => [lever.id, lever]));
  }

  it('lists the changes by the size of their effect, each with the result of its own trip', async () => {
    const data = await load();
    const current = calculateTrip(oneWay, 3, data);
    const levers = tripLevers(oneWay, 3, current, data);
    const sizes = levers.map(({ change }) => Math.abs(change));
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
    levers.forEach(({ trip, result, change }) => {
      expect(result).toEqual(calculateTrip(trip, 3, data));
      expect(result.perPassenger.total / current.perPassenger.total).toBeCloseTo(1 + change, 9);
    });
  });

  it('offers the other cabins, but not the current one', async () => {
    expect((await leversOf({})).cabinJ!.change).toBeCloseTo(3, 9);
    expect(Object.keys(await leversOf({ cabin: 'J' }))).toEqual(expect.arrayContaining(['cabinY', 'cabinW']));
    expect(await leversOf({ cabin: 'J' })).not.toHaveProperty('cabinJ');
  });

  it('leaves out a cabin that takes the same space', async () => {
    expect(await leversOf({ airports: ['PRG', 'LHR'] })).not.toHaveProperty('cabinW');
  });

  it('turns one way into a return and back', async () => {
    expect((await leversOf({})).return!.change).toBeCloseTo(1, 9);
    expect((await leversOf({ isReturn: true })).oneWay!.change).toBeCloseTo(-0.5, 9);
  });

  it('compares a direct trip with an example stop close to the route, and the other way round', async () => {
    const [from, stop, to] = (await leversOf({})).stop!.trip.airports;
    expect([from, to]).toEqual(['PRG', 'JFK']);
    expect(EXAMPLE_STOPS).toContain(stop);
    const connected = await leversOf({ airports: ['PRG', 'FRA', 'JFK'] });
    expect(connected.direct!.trip.airports).toEqual(['PRG', 'JFK']);
    expect(connected).not.toHaveProperty('stop');
  });

  it('has no direct flight for a trip that ends where it starts', async () => {
    const levers = await leversOf({ airports: ['PRG', 'FRA', 'PRG'], isReturn: true });
    expect(levers).not.toHaveProperty('direct');
    expect(levers).toHaveProperty('oneWay');
  });

  it('has no example stop for a flight that is too short for one', async () => {
    expect(await leversOf({ airports: ['PRG', 'VIE'] })).not.toHaveProperty('stop');
  });

  it('shows a stop as a saving only when it is not one of the assumed aircraft or missing data', async () => {
    // Business in the smaller aircraft before the stop, and a direct flight beyond the fuel data.
    expect(await leversOf({ cabin: 'J' })).not.toHaveProperty('stop');
    expect(await leversOf({ airports: ['LHR', 'SYD'] })).not.toHaveProperty('stop');
    expect((await leversOf({ airports: ['DPS', 'VIE'] })).stop!.change).toBeLessThan(0);
  });

  it('hides a direct flight that is worse only because of the assumed aircraft', async () => {
    const trip = { airports: ['PRG', 'KEF', 'JFK'], cabin: 'J' } as const;
    expect(await leversOf({ ...trip, airports: [...trip.airports] })).not.toHaveProperty('direct');
    const sameAircraft = await leversOf({ ...trip, airports: [...trip.airports], aircraft: 'B789' });
    expect(sameAircraft.direct!.change).toBeLessThan(0);
  });

  it('knows when a change rests on a rougher estimate', async () => {
    expect(estimateNotes((await leversOf({})).cabinW!.result)).toEqual(['result.notInLayout']);
    expect(estimateNotes((await leversOf({ airports: ['LHR', 'SIN', 'SYD'] })).direct!.result))
      .toEqual(['result.extrapolated']);
    expect(estimateNotes((await leversOf({})).stop!.result)).toEqual([]);
  });

  it('knows all airports of the example stops', async () => {
    const { reference } = await load();
    expect(EXAMPLE_STOPS.filter((code) => !Object.hasOwn(reference.airports, code))).toEqual([]);
  });

  it('offers a newer aircraft only where there is one, and the way back to the typical one', async () => {
    const short = await leversOf({ airports: ['PRG', 'LHR'] });
    expect(short.newer!.trip.aircraft).toBe('A20N');
    expect(short.newer!.change).toBeLessThan(0);
    expect(short).not.toHaveProperty('typical');
    expect(await leversOf({})).not.toHaveProperty('newer');
    const changed = await leversOf({ airports: ['PRG', 'LHR'], aircraft: 'A20N' });
    expect(changed.typical!.trip.aircraft).toBeUndefined();
    expect(changed).not.toHaveProperty('newer');
  });
});
