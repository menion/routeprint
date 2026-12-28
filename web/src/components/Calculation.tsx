import type { Result, TraceStep } from '@routeprint/engine';
import { formatExact, formatNumber, formatPercent } from '../format';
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
}

/** Every step of the engine's trace with its value and sources, in calculation order. */
export default function Calculation({ locale, trip, result }: Props) {
  const { t } = useTranslations(locale);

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
    return unit.startsWith('k') ? `${number}\u00a0${unit.replace('CO2', 'CO₂')}` : number;
  }

  function steps(list: TraceStep[]) {
    return (
      <ol class="rp-steps">
        {list.map((step) => (
          <li key={step.id} class={step.id === 'total' ? 'is-total' : undefined}>
            <span>
              {t(`step.${step.id}` as MessageKey, { factor: formatExact(step.factor ?? 1, locale) })}
              {step.fallback && ` (${t('step.typical')})`}
              {step.sources.length > 0 && <SourceLinks locale={locale} ids={step.sources} />}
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
      <p class="rp-hint">
        {t('step.versions', { methodology: result.methodology, data: result.data })}
        {' '}<a href={`/${locale}/how-it-works`}>{t('step.howItWorks')}</a>
      </p>
      <p class="rp-hint">
        {t('step.free')}{' '}<a href={`/${locale}/about#support`}>{t('footer.support')}</a>
      </p>
    </div>
  );
}
