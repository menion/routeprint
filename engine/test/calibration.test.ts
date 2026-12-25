import { describe, expect, it } from 'vitest';
import { calculate } from '../src/index.js';
import type { Cabin } from '../src/index.js';
import { loadMethodology, shippedData } from './fixtures.js';

const m = loadMethodology('2026.1');

// Google Travel Impact Model, PRG-JFK one way, well-to-wake kg CO2e per passenger (CC BY-SA 4.0).
const TIM_PRG_JFK: Partial<Record<Cabin, number>> = { economy: 417.5, premium: 579.6, business: 1434.2 };

// Not evidence of accuracy yet: the match depends on the passengerShare placeholder. At the payload
// share of about 0.73 the results are about 27 % lower. Set again once cargo and seats are sourced.
const TOLERANCE = 0.15;

describe('calibration against Google TIM', () => {
  for (const [cabin, tim] of Object.entries(TIM_PRG_JFK) as [Cabin, number][]) {
    it(`PRG-JFK ${cabin} is within ${TOLERANCE * 100} % of TIM`, () => {
      const r = calculate({
        legs: [{ mode: 'flight', from: 'PRG', to: 'JFK' }], passengers: 1, cabin,
      }, m, shippedData);
      const wtw = r.perPassenger.combustion + r.perPassenger.production;
      expect(Math.abs(wtw / tim - 1), `${wtw.toFixed(1)} kg vs TIM ${tim}`).toBeLessThan(TOLERANCE);
    });
  }
});
