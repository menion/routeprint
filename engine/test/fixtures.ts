import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import type { Aircraft, Methodology, ReferenceData } from '../src/index.js';

export function loadMethodology(version: string): Methodology {
  const url = new URL(`../../methodology/${version}/flight.yaml`, import.meta.url);
  return parse(readFileSync(url, 'utf8')) as Methodology;
}

/** The aircraft tables shipped in data/aircraft.json. */
export const shippedAircraft = JSON.parse(
  readFileSync(new URL('../../data/aircraft.json', import.meta.url), 'utf8'),
).aircraft as Record<string, Aircraft>;

/**
 * Synthetic aircraft with round numbers: tests check the engine's arithmetic, not real fuel data.
 */
export const syntheticData: ReferenceData = {
  version: 'test',
  airports: {
    PRG: { lat: 50.1008, lon: 14.26 },
    FRA: { lat: 50.0333, lon: 8.5706 },
    JFK: { lat: 40.6398, lon: -73.7789 },
    EQA: { lat: 0, lon: 0 },
    EQB: { lat: 0, lon: 1 },
  },
  aircraft: {
    A320: {
      icao: 'A320',
      name: 'Synthetic narrow-body',
      body: 'narrow',
      ltoFuelKg: 800,
      ccdFuelKg: [[125, 1000], [500, 3000], [1000, 5500], [3000, 15500]],
      seats: { economy: 144, business: 12 },
      seatsSource: 'synthetic',
      source: 'synthetic',
    },
    B789: {
      icao: 'B789',
      name: 'Synthetic wide-body',
      body: 'wide',
      ltoFuelKg: 1600,
      ccdFuelKg: [[500, 6000], [1000, 11000], [5000, 53000], [8000, 85000]],
      seats: { economy: 200, premium: 20, business: 40 },
      seatsSource: 'synthetic',
      source: 'synthetic',
    },
  },
};

/** The shipped aircraft tables with the test airports. */
export const shippedData: ReferenceData = {
  version: 'shipped',
  airports: syntheticData.airports,
  aircraft: shippedAircraft,
};
