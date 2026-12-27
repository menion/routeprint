import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { resolveAirport, searchAirports, toAirports } from '../src/airports';
import type { AirportRow } from '../src/airports';
import { AIRCRAFT_NAMES, tripUrl } from '../src/trip';
import { DATA_VERSION, METHODOLOGY_VERSION } from '../src/versions';

function data<T>(file: string): T {
  return JSON.parse(
    readFileSync(new URL(`../public/data/${DATA_VERSION}/${file}`, import.meta.url), 'utf8'),
  ) as T;
}

describe('airport data', () => {
  const coords = data<Record<string, [number, number]>>('coords.json');
  const airports = data<AirportRow[]>('airports.json');

  it('has the same airports in both files, with a code, name and country', () => {
    expect(airports.map(([code]) => code)).toEqual(Object.keys(coords));
    airports.forEach(([code, name, , country]) => {
      expect(code).toMatch(/^[A-Z]{3}$/);
      expect(name).not.toBe('');
      expect(country).toMatch(/^[A-Z]{2}$/);
    });
  });

  it('has coordinates in range, Prague where it belongs', () => {
    Object.values(coords).forEach(([lat, lon]) => {
      expect(Math.abs(lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(lon)).toBeLessThanOrEqual(180);
    });
    expect(coords['PRG']![0]).toBeCloseTo(50.1, 1);
    expect(coords['PRG']![1]).toBeCloseTo(14.26, 1);
  });
});

describe('airport search', () => {
  const airports = toAirports(data<AirportRow[]>('airports.json'), 'en');
  const codes = (text: string) => searchAirports(airports, text).map((airport) => airport.code);

  it.each([
    ['a city', 'Prague', 'PRG'],
    ['the start of a city', 'reykj', 'KEF'],
    ['a code', 'jfk', 'JFK'],
    ['the code of a small airport', 'BRA', 'BRA'],
    ['an abbreviation with dots', 'Washington, D.C.', 'DCA'],
    ['an airport name', 'heathrow', 'LHR'],
    ['another name of the city', 'Praha', 'PRG'],
    ['a name without its accents', 'malaga', 'AGP'],
    ['a letter that is not an accent', 'Tromso', 'TOS'],
    ['a city and its country', 'london canada', 'YXU'],
    ['a city and a short country name', 'London UK', 'LGW'],
    ['a typo', 'barcelna', 'BCN'],
    ['a missing letter in an unfinished word', 'stokho', 'ARN'],
    ['an extra letter in an unfinished word', 'stocckh', 'ARN'],
    ['swapped letters', 'Pargue', 'PRG'],
    ['two typos in a long word', 'amstredamm', 'AMS'],
    ['a typo in a city of two words', 'san fransisco', 'SFO'],
    ['a typo in a city that is part of another', 'mimai', 'MIA'],
  ])('finds %s: %s', (_, text, code) => {
    expect(codes(text)[0]).toBe(code);
  });

  it.each([
    ['its name in Czech', 'praha česko'],
    ['its name in English', 'prague czechia'],
  ])('finds a city and its country on Czech pages: %s', (_, text) => {
    const czech = toAirports(data<AirportRow[]>('airports.json'), 'cs');
    expect(searchAirports(czech, text)[0]?.code).toBe('PRG');
  });

  it('gives the airports of a country for its whole name, a city of that name first', () => {
    const rows = data<AirportRow[]>('airports.json');
    const countryOf = new Map(rows.map(([code, , , country]) => [code, country]));
    const found = searchAirports(toAirports(rows, 'cs'), 'Island');
    expect(found.map(({ code }) => countryOf.get(code))).toEqual(Array(8).fill('IS'));
    expect(codes('Niger').map((code) => countryOf.get(code))[0]).toBe('NE');
    expect(codes('Mexico')[0]).toBe('MEX');
    expect(codes('Kenya')[0]).toBe('NBO');
    expect(codes('Salvador')[0]).toBe('SSA');
  });

  it('puts the large airports of a city first, then others with its name', () => {
    expect(codes('London').slice(0, 2).sort()).toEqual(['LGW', 'LHR']);
    expect(codes('New York').slice(0, 3)).toEqual(['JFK', 'LGA', 'EWR']);
  });

  it('gives nothing for one letter or nonsense', () => {
    expect(codes('p')).toEqual([]);
    expect(codes('  ')).toEqual([]);
    expect(codes('qqqqzzzz')).toEqual([]);
  });

  it('labels an airport without a city by its name', () => {
    airports.forEach((airport) => expect(airport.label).toMatch(/^\S.* \([A-Z]{3}\)$/));
  });

  it('resolves a label, a code or the only match, but does not choose between several', () => {
    const resolved = (text: string) => resolveAirport(airports, text)?.code;
    expect(resolved('Prague (PRG)')).toBe('PRG');
    expect(resolved(' lhr ')).toBe('LHR');
    expect(resolved('LAS')).toBe('LAS');
    expect(resolved('sea')).toBe('SEA');
    expect(resolved('prague')).toBe('PRG');
    expect(resolved('London')).toBeUndefined();
    expect(resolved('')).toBeUndefined();
  });

  it.each([
    ['the start of another name', 'Essen'],
    ['a typo away from another name', 'Odessa'],
    ['a word of another name', 'Oxford'],
    ['a city and the code of another airport', 'Hue'],
    ['an island and the code of another airport', 'Kos'],
    ['another name and the code of another airport', 'Goa'],
    ['a city with a second airport outside it', 'Tokyo'],
  ])('does not resolve %s: %s', (_, text) => {
    expect(resolveAirport(airports, text)).toBeUndefined();
  });
});

describe('sources page', () => {
  it('says for every source in the bibliography what it is used for and its license', () => {
    const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
    const listed = (JSON.parse(read('sources/bibliography.json')) as { id: string }[]).map(({ id }) => id);
    const { groups } = parse(read('content/en/sources.yaml')) as {
      groups: { sources: Record<string, { use: string; license: string }> }[];
    };
    const described = groups.flatMap(({ sources }) => Object.entries(sources));
    expect(described.map(([id]) => id).sort()).toEqual(listed.sort());
    described.forEach(([, { use, license }]) => {
      [use, license].forEach((text) => expect(text).toMatch(/\S/));
    });
  });
});

describe('trip link', () => {
  const versions = `m=${METHODOLOGY_VERSION}&d=${DATA_VERSION}`;

  it('leaves out defaults but pins the versions', () => {
    expect(tripUrl('en', {
      airports: ['PRG', 'JFK'], isReturn: false, cabin: 'Y', passengers: 1,
    })).toBe(`/en/flight?legs=PRG-JFK&${versions}`);
  });

  it('writes a return with a stop as four legs, each with the aircraft', () => {
    expect(tripUrl('en', {
      airports: ['PRG', 'FRA', 'JFK'], isReturn: true, cabin: 'J', passengers: 2, aircraft: 'B789',
    })).toBe('/en/flight?legs=PRG-FRA:B789,FRA-JFK:B789,JFK-FRA:B789,FRA-PRG:B789'
      + `&cabin=J&pax=2&${versions}`);
  });

  it('offers exactly the aircraft that have fuel data', () => {
    const tables = data<{ aircraft: Record<string, unknown> }>('aircraft.json');
    expect(Object.keys(AIRCRAFT_NAMES).sort()).toEqual(Object.keys(tables.aircraft).sort());
  });
});
