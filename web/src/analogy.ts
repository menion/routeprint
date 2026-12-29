import type { ReferencePoints } from './calculation';

/** To warm one liter of water by 1 °C: 4.18 kJ, a physical constant. */
const KWH_PER_LITER_DEGREE = 4.18 / 3600;

/** The heat in the water of one hot bath and the footprint of heating it with gas. */
export function hotBath(
  { bathWater, boilerEfficiency, naturalGas }: ReferencePoints,
): { kWh: number; kg: number } {
  const degrees = bathWater.warmCelsius - bathWater.coldCelsius;
  const kWh = bathWater.value * degrees * KWH_PER_LITER_DEGREE;
  return { kWh, kg: kWh / boilerEfficiency.value * naturalGas.value };
}
