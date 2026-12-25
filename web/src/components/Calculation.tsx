import type { Result, TraceStep } from '@routeprint/engine';
import type { CalculationData } from '../calculation';
import { formatNumber, formatPercent } from '../format';
import { useTranslations } from '../i18n';
import type { MessageKey } from '../i18n';
import { AIRCRAFT_NAMES, tripLegs } from '../trip';
import type { TripInput } from '../trip';
import SourceLinks from './SourceLinks';

const PERCENT_STEPS = ['loadFactor', 'passengerShare', 'fuelShare'];

interface Props {
  locale: string;
  trip: TripInput;
  result: Result;
  data: CalculationData;
  nonCo2: number;
}

/** Every step of the engine's trace with its value and sources, in calculation order. */
export default function Calculation({ locale, trip, result, data, nonCo2 }: Props) {
  const { t } = useTranslations(locale);
  const { fuelCo2, fuelWtt } = data.methodology;
  // As cited, not rounded like results.
  const exact = new Intl.NumberFormat(locale, { maximumFractionDigits: 6 });
  const factors: Record<string, string> = {
    combustion: exact.format(fuelCo2.value),
    production: exact.format(fuelWtt.value),
    nonCo2: exact.format(nonCo2 - 1),
  };

  function valueOf({ id, value, unit }: TraceStep): string {
    if (id === 'aircraft') {
      return AIRCRAFT_NAMES[value]!;
    }
    if (typeof value === 'string') {
      return t(`cabin.${trip.cabin}`);
    }
    if (PERCENT_STEPS.includes(id)) {
      return formatPercent(value, locale);
    }
    const number = formatNumber(value, locale);
    return unit.startsWith('k') ? `${number} ${unit}` : number;
  }

  function steps(list: TraceStep[]) {
    return (
      <ol class="rp-steps">
        {list.map((step) => (
          <li key={step.id} class={step.id === 'total' ? 'is-total' : undefined}>
            <span>
              {t(`step.${step.id}` as MessageKey, { factor: factors[step.id] ?? '' })}
              {step.fallback && ` (${t('step.typical')})`}
              {step.sources.length > 0 && <SourceLinks ids={step.sources} />}
            </span>
            <b>{valueOf(step)}</b>
          </li>
        ))}
      </ol>
    );
  }

  return (
    <div class="rp-calculation">
      {tripLegs(trip).map(([from, to], i) => (
        <section key={i}>
          <h2>{t('step.flight', { from, to })}</h2>
          {steps(result.trace.filter((step) => step.leg === i))}
        </section>
      ))}
      <section>
        <h2>{t('step.together')}</h2>
        {steps(result.trace.filter((step) => step.leg === undefined))}
      </section>
      <p class="rp-hint">{t('step.versions', { methodology: result.methodology, data: result.data })}</p>
    </div>
  );
}
