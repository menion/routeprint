import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  changeFlights, loadFlights, mergeFlights, parseFlights, serializeFlights, toFlights, tripOf,
} from '../src/flights';
import type { Flight } from '../src/flights';
import type { TripInput } from '../src/trip';

const trip: TripInput = { airports: ['PRG', 'FRA', 'JFK'], isReturn: true, cabin: 'J', passengers: 3, aircraft: 'B789' };
const prgJfk: Flight = { legs: 'PRG-JFK', cabin: 'Y', date: '2026-05-12' };

function file(...flights: unknown[]): string {
  return JSON.stringify({ format: 'routeprint-flights', version: 1, flights });
}

describe('flights of a trip', () => {
  it('are two for a return, each with its own date', () => {
    expect(toFlights(trip, ['2026-12-28', '2027-01-04'])).toEqual([
      { legs: 'PRG-FRA:B789,FRA-JFK:B789', cabin: 'J', date: '2026-12-28' },
      { legs: 'JFK-FRA:B789,FRA-PRG:B789', cabin: 'J', date: '2027-01-04' },
    ]);
  });

  it('become a trip for one person again', () => {
    const [wayThere] = toFlights(trip, ['2026-12-28', '2027-01-04']);
    expect(tripOf(wayThere!)).toEqual({ ...trip, isReturn: false, passengers: 1 });
  });

  it('are not calculated with an aircraft this version does not know', () => {
    expect(tripOf({ ...prgJfk, legs: 'PRG-JFK:ZZZZ' })).toBeUndefined();
  });
});

describe('list of flights', () => {
  it('has the newest first and no flight twice', () => {
    const older = { ...prgJfk, date: '2025-01-01' };
    expect(mergeFlights([older, prgJfk], [{ ...prgJfk }])).toEqual([prgJfk, older]);
  });

  it('is the same after an export and an import', () => {
    const flights = mergeFlights([prgJfk], toFlights(trip, ['2026-12-28', '2027-01-04']));
    expect(parseFlights(serializeFlights(flights))).toEqual({ flights, unreadable: 0 });
  });

  it.each([
    ['a day that does not exist', { ...prgJfk, date: '2026-02-30' }],
    ['a year out of range', { ...prgJfk, date: '0026-05-12' }],
    ['another date format', { ...prgJfk, date: '12.5.2026' }],
    ['an unknown cabin', { ...prgJfk, cabin: 'Z' }],
    ['something that is not a route', { ...prgJfk, legs: '<b>PRG</b>' }],
    ['too many flights', { ...prgJfk, legs: 'PRG-FRA,FRA-LHR,LHR-JFK' }],
    ['a flight to where it starts', { ...prgJfk, legs: 'PRG-PRG' }],
    ['flights that do not connect', { ...prgJfk, legs: 'PRG-FRA,LHR-JFK' }],
    ['two aircraft', { ...prgJfk, legs: 'PRG-FRA:A320,FRA-JFK:B789' }],
    ['no flight at all', null],
  ])('leaves out and counts %s', (_, entry) => {
    expect(parseFlights(file(entry, prgJfk))).toEqual({ flights: [prgJfk], unreadable: 1 });
  });

  it('keeps an aircraft that only another version knows', () => {
    const flight = { ...prgJfk, legs: 'PRG-JFK:ZZZZ' };
    expect(parseFlights(file(flight))).toEqual({ flights: [flight], unreadable: 0 });
  });

  it('keeps nothing else that an imported file has', () => {
    expect(parseFlights(file({ ...prgJfk, note: 'x' })).flights).toEqual([prgJfk]);
  });

  it.each([
    ['another file', '{"flights": []}'], ['no JSON', 'PRG,JFK'], ['nothing', 'null'],
    ['a newer version', '{"format": "routeprint-flights", "version": 2, "flights": []}'],
  ])('is not read from %s', (_, text) => {
    expect(() => parseFlights(text)).toThrow();
  });
});

describe('stored flights', () => {
  let stored: Map<string, string>;

  beforeEach(() => {
    stored = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    });
    return () => vi.unstubAllGlobals();
  });

  it('are empty at first and kept after a change', () => {
    expect(loadFlights()).toEqual([]);
    expect(changeFlights((flights) => [...flights, prgJfk])).toEqual([prgJfk]);
    expect(loadFlights()).toEqual([prgJfk]);
  });

  it.each([
    ['from a newer version', '{"format": "routeprint-flights", "version": 2, "flights": []}'],
    ['with a flight it cannot read', file(prgJfk, { ...prgJfk, cabin: 'Z' })],
  ])('are never overwritten when they are %s', (_, text) => {
    stored.set('flights', text);
    expect(changeFlights(() => [prgJfk])).toBeUndefined();
    expect(stored.get('flights')).toBe(text);
  });

  it('report a browser without storage', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => { throw new DOMException('full', 'QuotaExceededError'); },
    });
    expect(changeFlights(() => [prgJfk])).toBeUndefined();
  });
});
