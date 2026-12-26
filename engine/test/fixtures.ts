import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { AIRPORTS_SOURCE, airportsFromCoords, calculate } from '../src/index.js';
import type { Aircraft, Cabin, Methodology, ReferenceData, Result } from '../src/index.js';
import { DATA_VERSION } from '../../web/src/versions.js';

/** A text file by its path from the repository root. */
export function read(path: string): string {
  return readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
}

export function loadMethodology(version: string): Methodology {
  return parse(read(`methodology/${version}/flight.yaml`)) as Methodology;
}

function readShipped<T>(file: string): T {
  return JSON.parse(read(`web/public/data/${DATA_VERSION}/${file}`)) as T;
}

/** The generated fuel tables. */
export const shippedTables = readShipped<{
  passengerLoadFactor: number; aircraft: Record<string, Aircraft>;
}>('aircraft.json');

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
  airportsSource: 'synthetic',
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

/** The data the site ships. */
export const shippedData: ReferenceData = {
  version: DATA_VERSION,
  airports: airportsFromCoords(readShipped<Record<string, [number, number]>>('coords.json')),
  airportsSource: AIRPORTS_SOURCE,
  aircraft: shippedTables.aircraft,
};

/** One passenger on one leg with the shipped data. */
export function shippedLeg(
  m: Methodology, from: string, to: string, cabin: Cabin, aircraft?: string,
): Result {
  return calculate({
    legs: [{ mode: 'flight', from, to, ...(aircraft ? { aircraft } : {}) }], passengers: 1, cabin,
  }, m, shippedData);
}
