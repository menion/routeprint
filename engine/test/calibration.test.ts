import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { calculate } from '../src/index.js';
import type { Aircraft, Cabin, ReferenceData } from '../src/index.js';
import { loadMethodology } from './fixtures.js';

const m = loadMethodology('2026.1');
const aircraft = JSON.parse(
  readFileSync(new URL('../../data/aircraft.json', import.meta.url), 'utf8'),
).aircraft as Record<string, Aircraft>;

const data: ReferenceData = {
  version: 'calibration',
  // OurAirports coordinates (public domain).
  airports: {
    PRG: { lat: 50.1008, lon: 14.26 },
    JFK: { lat: 40.6398, lon: -73.7789 },
  },
  aircraft,
};

// Google Travel Impact Model, PRG-JFK one way, well-to-wake kg CO2e per passenger (CC BY-SA 4.0).
const TIM_PRG_JFK: Partial<Record<Cabin, number>> = { economy: 417.5, premium: 579.6, business: 1434.2 };

// Allowed deviation until the cargo share and per-type seat layouts are sourced (A9 calibration).
const TOLERANCE = 0.15;

describe('calibration against Google TIM', () => {
  for (const [cabin, tim] of Object.entries(TIM_PRG_JFK) as [Cabin, number][]) {
    it(`PRG-JFK ${cabin} is within ${TOLERANCE * 100} % of TIM`, () => {
      const r = calculate({ legs: [{ mode: 'flight', from: 'PRG', to: 'JFK' }], passengers: 1, cabin }, m, data);
      const wtw = r.perPassenger.combustion + r.perPassenger.production;
      expect(Math.abs(wtw / tim - 1), `${wtw.toFixed(1)} kg vs TIM ${tim}`).toBeLessThan(TOLERANCE);
    });
  }
});
