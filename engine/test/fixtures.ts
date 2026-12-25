import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { calculate } from '../src/index.js';
import type { Aircraft, Cabin, Methodology, ReferenceData, Result } from '../src/index.js';
import { DATA_VERSION } from '../../web/src/versions.js';

export function loadMethodology(version: string): Methodology {
  const url = new URL(`../../methodology/${version}/flight.yaml`, import.meta.url);
  return parse(readFileSync(url, 'utf8')) as Methodology;
}

/** The generated fuel tables. */
export const shippedTables = JSON.parse(
  readFileSync(
    new URL(`../../web/public/data/${DATA_VERSION}/aircraft.json`, import.meta.url), 'utf8',
  ),
) as { passengerLoadFactor: number; aircraft: Record<string, Aircraft> };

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

/** The shipped aircraft tables with airports from OurAirports (public domain). */
export const shippedData: ReferenceData = {
  version: 'shipped',
  airports: {
    ...syntheticData.airports,
    BOS: { lat: 42.3620, lon: -71.0079 },
    CAI: { lat: 30.1115, lon: 31.3967 },
    CDG: { lat: 49.0090, lon: 2.5541 },
    DXB: { lat: 25.2498, lon: 55.3710 },
    GRU: { lat: -23.4313, lon: -46.4700 },
    HKG: { lat: 22.3118, lon: 113.9149 },
    HND: { lat: 35.5497, lon: 139.7870 },
    IST: { lat: 41.2749, lon: 28.7321 },
    LAX: { lat: 33.9425, lon: -118.4080 },
    LHR: { lat: 51.4707, lon: -0.4599 },
    MAD: { lat: 40.4934, lon: -3.5722 },
    ORD: { lat: 41.9786, lon: -87.9048 },
    SIN: { lat: 1.3502, lon: 103.9940 },
    TLV: { lat: 32.0114, lon: 34.8867 },
  },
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
