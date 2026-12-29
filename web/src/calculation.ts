import { AIRPORTS_SOURCE, airportsFromCoords, calculate } from '@routeprint/engine';
import type {
  Aircraft, Cabin, Methodology, Parameter, ReferenceData, Result, TraceStep,
} from '@routeprint/engine';
import { fetchJson } from './fetchJson';
import type { MessageKey } from './i18n';
import { tripLegs } from './trip';
import type { CabinCode, TripInput } from './trip';

const CABINS: Record<CabinCode, Cabin> = { Y: 'economy', W: 'premium', J: 'business', F: 'first' };

/** What a footprint is compared with, from the methodology's context.yaml. */
export interface ReferencePoints {
  /** One person's footprint for a year that is compatible with 1.5 °C. */
  yearlyBudget: Parameter & { year: number };
  /** The footprint of an average person worldwide in a year. */
  worldAverage: Parameter & { year: number };
  /** Driving an average gasoline SUV for one kilometer. */
  averageSuv: Parameter & { litersPer100Km: number };
  /** The water of one hot bath. */
  bathWater: Parameter & { warmCelsius: number; coldCelsius: number };
  /** The part of the energy in the gas that reaches the hot water. */
  boilerEfficiency: Parameter;
  /** Burning and producing gas for one kWh. */
  naturalGas: Parameter;
}

export interface CalculationData extends ReferencePoints {
  methodology: Methodology;
  reference: ReferenceData;
}

/** Everything a result needs, in the versions a link asks for. */
export async function loadCalculationData(
  methodologyVersion: string, dataVersion: string,
): Promise<CalculationData> {
  const [methodology, coords, tables] = await Promise.all([
    fetchJson<{ flight: Methodology; context: ReferencePoints }>(
      `/data/methodology/${methodologyVersion}.json`,
    ),
    fetchJson<Record<string, [number, number]>>(`/data/${dataVersion}/coords.json`),
    fetchJson<{ aircraft: Record<string, Aircraft> }>(`/data/${dataVersion}/aircraft.json`),
  ]);
  return {
    methodology: methodology.flight,
    ...methodology.context,
    reference: {
      version: dataVersion,
      airports: airportsFromCoords(coords),
      airportsSource: AIRPORTS_SOURCE,
      aircraft: tables.aircraft,
    },
  };
}

/** The values someone can choose for the climate effects beyond CO2, lowest first. */
export function nonCo2Values({ nonCo2 }: Methodology): { low: number; recommended: number; high: number } {
  const values = nonCo2.alternatives.map((alternative) => alternative.value);
  return { low: Math.min(...values), recommended: nonCo2.value, high: Math.max(...values) };
}

/** All values of one step together, such as the kilometers of every flight. */
export function sumSteps(trace: TraceStep[], id: string): number {
  return trace.filter((step) => step.id === id)
    .reduce((sum, step) => sum + Number(step.value), 0);
}

/** Texts for what makes a result a rougher estimate than usual. */
export function estimateNotes({ trace }: Result): MessageKey[] {
  return [
    ...(trace.some((step) => step.notInLayout) ? ['result.notInLayout' as const] : []),
    ...(trace.some((step) => step.extrapolated) ? ['result.extrapolated' as const] : []),
  ];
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
