import { describe, expect, it } from 'vitest';
import { calculate, ccdFuelKg, greatCircleKm, KM_PER_NM } from '../src/index.js';
import type { Trip } from '../src/index.js';
import { loadMethodology, syntheticData as data } from './fixtures.js';

const m = loadMethodology('2026.1');
const a320 = data.aircraft['A320']!;
const b789 = data.aircraft['B789']!;

function trip(legs: [string, string, string?][], cabin: Trip['cabin'] = 'economy', passengers = 1): Trip {
  return {
    legs: legs.map(([from, to, aircraft]) => ({ mode: 'flight', from, to, ...(aircraft ? { aircraft } : {}) })),
    passengers,
    cabin,
  };
}

function stepValue(result: ReturnType<typeof calculate>, id: string, leg = 0): number {
  const step = result.trace.find((s) => s.id === id && s.leg === leg);
  return step!.value as number;
}

describe('greatCircleKm', () => {
  it('gives one degree of longitude on the equator as 2πR / 360', () => {
    const km = greatCircleKm({ lat: 0, lon: 0 }, { lat: 0, lon: 1 }, 6371.0088);
    expect(km).toBeCloseTo(2 * Math.PI * 6371.0088 / 360, 9);
  });

  it('gives Prague to New York JFK as about 6,550 km', () => {
    const km = greatCircleKm(data.airports['PRG']!, data.airports['JFK']!, m.earthRadiusKm.value);
    expect(km).toBeGreaterThan(6540);
    expect(km).toBeLessThan(6570);
  });
});

describe('ccdFuelKg', () => {
  it('returns the table value on a band', () => {
    expect(ccdFuelKg(a320, 500)).toBe(3000);
  });

  it('interpolates linearly between bands', () => {
    expect(ccdFuelKg(a320, 750)).toBe(4250);
  });

  it('extrapolates from the two nearest bands outside the table', () => {
    expect(ccdFuelKg(a320, 50)).toBeCloseTo(1000 - 2000 / 375 * 75, 9);
    expect(ccdFuelKg(a320, 4000)).toBe(20500);
  });

  it('never returns negative fuel', () => {
    const steep = { ...a320, ccdFuelKg: [[100, 100], [200, 1000]] as [number, number][] };
    expect(ccdFuelKg(steep, 0)).toBe(0);
  });
});

describe('calculate', () => {
  it('follows distance, fuel, allocation and scope steps for one leg', () => {
    const r = calculate(trip([['EQA', 'EQB']]), m, data);
    const gc = 2 * Math.PI * 6371.0088 / 360;
    const flown = gc * 1.052;
    const fuel = 800 + ccdFuelKg(a320, flown / KM_PER_NM);
    const share = 0.995 / ((144 + 12 * 1.5) * 0.83);
    const combustion = fuel * share * 3.1894;
    const production = fuel * share * 0.6465;

    expect(stepValue(r, 'greatCircle')).toBeCloseTo(gc, 9);
    expect(stepValue(r, 'flownDistance')).toBeCloseTo(flown, 9);
    expect(stepValue(r, 'fuelShare')).toBeCloseTo(share, 12);
    expect(r.perPassenger.combustion).toBeCloseTo(combustion, 9);
    expect(r.perPassenger.production).toBeCloseTo(production, 9);
    expect(r.perPassenger.nonCo2).toBeCloseTo(combustion * 0.7, 9);
    expect(r.perPassenger.total).toBeCloseTo(combustion * 1.7 + production, 9);
  });

  it('reports the methodology and data versions', () => {
    const r = calculate(trip([['EQA', 'EQB']]), m, data);
    expect(r.methodology).toBe('2026.1');
    expect(r.data).toBe('test');
  });

  it('picks the default aircraft by flown distance and marks it as a fallback', () => {
    const shortHaul = calculate(trip([['PRG', 'FRA']]), m, data);
    const longHaul = calculate(trip([['PRG', 'JFK']]), m, data);
    const aircraftStep = (r: typeof shortHaul) => r.trace.find((s) => s.id === 'aircraft')!;

    expect(aircraftStep(shortHaul).value).toBe('A320');
    expect(aircraftStep(longHaul).value).toBe('B789');
    expect(aircraftStep(longHaul).fallback).toBe(true);
  });

  it('uses a chosen aircraft without a fallback mark', () => {
    const r = calculate(trip([['PRG', 'FRA', 'B789']]), m, data);
    const step = r.trace.find((s) => s.id === 'aircraft')!;
    expect(step.value).toBe('B789');
    expect(step.fallback).toBeUndefined();
  });

  it('weights cabins by seat area per body type', () => {
    const economy = calculate(trip([['PRG', 'JFK']], 'economy'), m, data);
    const business = calculate(trip([['PRG', 'JFK']], 'business'), m, data);
    const narrowBusiness = calculate(trip([['PRG', 'FRA']], 'business'), m, data);
    const narrowEconomy = calculate(trip([['PRG', 'FRA']], 'economy'), m, data);

    expect(business.perPassenger.total / economy.perPassenger.total).toBeCloseTo(4, 9);
    expect(narrowBusiness.perPassenger.total / narrowEconomy.perPassenger.total).toBeCloseTo(1.5, 9);
  });

  it('gives the range as CO2 only (low) and the high non-CO2 setting', () => {
    const r = calculate(trip([['PRG', 'JFK']]), m, data);
    const { combustion, production } = r.perPassenger;
    expect(r.range.low).toBeCloseTo(combustion + production, 9);
    expect(r.range.high).toBeCloseTo(combustion * 3 + production, 9);
    expect(r.range.low).toBeLessThan(r.perPassenger.total);
    expect(r.range.high).toBeGreaterThan(r.perPassenger.total);
  });

  it('scales the trip totals by passengers, not the per-passenger figure', () => {
    const one = calculate(trip([['PRG', 'JFK']]), m, data);
    const three = calculate(trip([['PRG', 'JFK']], 'economy', 3), m, data);
    expect(three.perPassenger.total).toBe(one.perPassenger.total);
    expect(three.trip.total).toBeCloseTo(one.perPassenger.total * 3, 9);
  });

  it('sums legs, and a stop adds a second take-off and landing', () => {
    const direct = calculate(trip([['PRG', 'JFK']]), m, data);
    const viaFra = calculate(trip([['PRG', 'FRA'], ['FRA', 'JFK']]), m, data);
    const legFuel = stepValue(viaFra, 'fuelPerPassenger', 0) + stepValue(viaFra, 'fuelPerPassenger', 1);

    expect(viaFra.perPassenger.combustion).toBeCloseTo(legFuel * 3.1894, 9);
    expect(viaFra.perPassenger.total).toBeGreaterThan(direct.perPassenger.total);
  });

  it('lists every leg step in the trace with its sources', () => {
    const r = calculate(trip([['PRG', 'JFK']]), m, data);
    const ids = r.trace.filter((s) => s.leg === 0).map((s) => s.id);
    expect(ids).toEqual([
      'greatCircle', 'flownDistance', 'aircraft', 'fuelLto', 'fuelCcd', 'cabin', 'cabinWeight',
      'weightedSeats', 'loadFactor', 'passengerShare', 'fuelShare', 'fuelPerPassenger',
    ]);
    expect(stepValue(r, 'fuelLto')).toBe(b789.ltoFuelKg);
  });

  it('gives the factors of the steps that are one multiplication', () => {
    const r = calculate(trip([['PRG', 'JFK']]), m, data);
    const step = (id: string) => r.trace.find((s) => s.id === id)!;
    const result = (id: string, of: string) => step(id).factor! * (step(of).value as number);
    expect(result('flownDistance', 'greatCircle')).toBeCloseTo(step('flownDistance').value as number, 9);
    expect(result('combustion', 'fuelPerPassenger')).toBeCloseTo(r.perPassenger.combustion, 9);
    expect(result('production', 'fuelPerPassenger')).toBeCloseTo(r.perPassenger.production, 9);
    expect(result('nonCo2', 'combustion')).toBeCloseTo(r.perPassenger.nonCo2, 9);
  });

  it('gives enough in the trace to recompute the fuel per passenger and the range', () => {
    const r = calculate(trip([['PRG', 'JFK']], 'business'), m, data);
    const value = (id: string) => stepValue(r, id);
    const share = value('passengerShare') * value('cabinWeight')
      / (value('weightedSeats') * value('loadFactor'));
    const bound = (id: string) => r.trace.find((s) => s.id === id)!;

    expect(value('fuelPerPassenger')).toBeCloseTo((value('fuelLto') + value('fuelCcd')) * share, 9);
    expect(bound('rangeLow').value).toBe(r.range.low);
    expect(bound('rangeHigh').value).toBe(r.range.high);
    expect(bound('rangeHigh').sources).toEqual(['lee-2021']);
  });

  it('prices a cabin the reference layout lacks by its seat area and marks it', () => {
    const cabin = (r: ReturnType<typeof calculate>) => r.trace.find((s) => s.id === 'cabin')!;
    const economy = calculate(trip([['PRG', 'JFK']]), m, data);
    const first = calculate(trip([['PRG', 'JFK']], 'first'), m, data);

    expect(cabin(first).notInLayout).toBe(true);
    expect(cabin(economy).notInLayout).toBeUndefined();
    expect(first.perPassenger.total / economy.perPassenger.total).toBeCloseTo(5, 9);
  });

  it('takes the passenger share by body type and great-circle distance', () => {
    const share = (to: string, aircraft: string) => {
      return stepValue(calculate(trip([['PRG', to, aircraft]]), m, data), 'passengerShare');
    };
    expect(share('JFK', 'B789')).toBe(0.77);
    expect(share('FRA', 'B789')).toBe(0.85);
    expect(share('JFK', 'A320')).toBe(0.995);
  });

  it('marks fuel outside the aircraft table, at either end, as extrapolated', () => {
    const inRange = calculate(trip([['PRG', 'FRA']]), m, data);
    const pastRange = calculate(trip([['PRG', 'JFK', 'A320']]), m, data);
    const ccd = (r: typeof inRange) => r.trace.find((s) => s.id === 'fuelCcd')!;

    const belowTable = calculate(trip([['EQA', 'EQB']]), m, data);

    expect(ccd(inRange).extrapolated).toBeUndefined();
    expect(ccd(pastRange).extrapolated).toBe(true);
    expect(ccd(belowTable).extrapolated).toBe(true);
  });

  it('treats an empty aircraft code as not chosen', () => {
    const t = trip([['PRG', 'JFK']]);
    t.legs[0]!.aircraft = '';
    expect(calculate(t, m, data)).toEqual(calculate(trip([['PRG', 'JFK']]), m, data));
  });

  it('rejects invalid input', () => {
    expect(() => calculate(trip([]), m, data)).toThrow('no legs');
    expect(() => calculate(trip([['PRG', 'XXX']]), m, data)).toThrow('Unknown airport');
    expect(() => calculate(trip([['PRG', 'JFK']], 'economy', 0), m, data)).toThrow('passenger');
    expect(() => calculate(trip([['PRG', 'JFK']], 'economy', 1e308), m, data)).toThrow('passenger');
    expect(() => calculate(trip([['PRG', 'JFK', 'ZZZZ']]), m, data)).toThrow('No fuel data');
    expect(() => calculate(trip([['PRG', 'JFK', 'constructor']]), m, data)).toThrow('No fuel data');
    expect(() => calculate(trip([['constructor', 'JFK']]), m, data)).toThrow('Unknown airport');
    expect(() => calculate(trip([['PRG', 'PRG']]), m, data)).toThrow('starts and ends');
    expect(() => calculate(trip([['PRG', 'JFK']], 'Economy' as Trip['cabin']), m, data))
      .toThrow('Invalid cabin');
  });
});
