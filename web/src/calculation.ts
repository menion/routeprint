import { airportsFromCoords, calculate } from '@routeprint/engine';
import type {
  Aircraft, Cabin, Methodology, Parameter, ReferenceData, Result,
} from '@routeprint/engine';
import { fetchJson } from './fetchJson';
import { tripLegs } from './trip';
import type { CabinCode, TripInput } from './trip';

const CABINS: Record<CabinCode, Cabin> = { Y: 'economy', W: 'premium', J: 'business', F: 'first' };

export interface CalculationData {
  methodology: Methodology;
  /** One person's footprint for a year that is compatible with 1.5 °C. */
  yearlyBudget: Parameter & { year: number };
  reference: ReferenceData;
}

/** Everything a result needs, in the versions a link asks for. */
export async function loadCalculationData(
  methodologyVersion: string, dataVersion: string,
): Promise<CalculationData> {
  const [methodology, coords, tables] = await Promise.all([
    fetchJson<{ flight: Methodology; context: Pick<CalculationData, 'yearlyBudget'> }>(
      `/data/methodology/${methodologyVersion}.json`,
    ),
    fetchJson<Record<string, [number, number]>>(`/data/${dataVersion}/coords.json`),
    fetchJson<{ aircraft: Record<string, Aircraft> }>(`/data/${dataVersion}/aircraft.json`),
  ]);
  return {
    methodology: methodology.flight,
    yearlyBudget: methodology.context.yearlyBudget,
    reference: {
      version: dataVersion,
      airports: airportsFromCoords(coords),
      aircraft: tables.aircraft,
    },
  };
}

/** The values someone can choose for the climate effects beyond CO2, lowest first. */
export function nonCo2Values({ nonCo2 }: Methodology): { low: number; recommended: number; high: number } {
  const values = nonCo2.alternatives.map((alternative) => alternative.value);
  return { low: Math.min(...values), recommended: nonCo2.value, high: Math.max(...values) };
}

/** The result for a trip, with the methodology's own non-CO2 value unless another is chosen. */
export function calculateTrip(
  trip: TripInput, nonCo2: number | undefined, { methodology, reference }: CalculationData,
): Result {
  const chosen = methodology.nonCo2.alternatives.find(({ value }) => value === nonCo2);
  return calculate({
    legs: tripLegs(trip).map(([from, to]) => {
      return { mode: 'flight', from, to, ...(trip.aircraft ? { aircraft: trip.aircraft } : {}) };
    }),
    passengers: trip.passengers,
    cabin: CABINS[trip.cabin],
  }, {
    ...methodology,
    nonCo2: { ...methodology.nonCo2, ...(chosen && { value: chosen.value, source: chosen.source }) },
  }, reference);
}
