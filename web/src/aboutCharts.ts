import type { TripInput } from './trip';

/**
 * Shares in the CO₂e of commercial flights in 2023 (icct-2026, Table 2: 872.4, 71.0 and 90.7 of
 * 1,034.1 Mt). Private jets are not a part of it: 15.6 Mt CO₂ (gossling-2024) to 851 Mt (icct-2026).
 */
export const FLIGHT_SHARES = [
  { id: 'passengers', value: 0.84 },
  { id: 'bellyCargo', value: 0.07 },
  { id: 'freighters', value: 0.09 },
  { id: 'privateJets', value: 0.02 },
] as const;

const trip = (to: string, cabin: TripInput['cabin']): TripInput => {
  return { airports: ['PRG', to], isReturn: true, cabin, passengers: 1 };
};

/** Example trips with the result of the current methodology in kg, which a test compares. */
export const EXAMPLE_TRIPS = [
  { id: 'shortTrip', trip: trip('BCN', 'Y'), kg: 391 },
  { id: 'longTrip', trip: trip('JFK', 'Y'), kg: 1236 },
  { id: 'businessTrip', trip: trip('JFK', 'J'), kg: 4944 },
] as const;
