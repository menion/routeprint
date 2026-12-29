import { useEffect, useMemo, useState } from 'preact/hooks';
import { budgetDate, budgetUse } from '../budget';
import { calculateTrip, estimateNotes, nonCo2Values, sumSteps } from '../calculation';
import type { CalculationData } from '../calculation';
import { formatMass, formatMassRange, formatNumber, formatRounded } from '../format';
import { useTranslations } from '../i18n';
import { AIRCRAFT_NAMES, legsText } from '../trip';
import type { TripInput } from '../trip';
import AddFlight from './AddFlight';
import Analogy from './Analogy';
import BudgetYear from './BudgetYear';
import Calculation from './Calculation';
import Comparisons from './Comparisons';
import Help from './Help';
import Levers from './Levers';
import RouteMap from './RouteMap';
import Share from './Share';
import SourceLinks from './SourceLinks';

interface Props {
  locale: string;
  trip: TripInput;
  /** Chosen non-CO2 multiplier; undefined means the recommended one. */
  nonCo2: number | undefined;
  data: CalculationData;
  /** The form is open; trying a change would replace the trip and lose what was typed. */
  isEditing: boolean;
  onNonCo2: (value: number | undefined) => void;
  /** City and code of an airport. */
  placeOf: (code: string) => string;
  /** Link to the result of another trip. */
  linkTo: (trip: TripInput) => string;
  onTry: (trip: TripInput) => void;
}

/** The footprint of a trip: what it means, how it came about, and what would change it. */
export default function Result({
  locale, trip, nonCo2, data, isEditing, onNonCo2, placeOf, linkTo, onTry,
}: Props) {
  const { t } = useTranslations(locale);
  const result = useMemo(() => calculateTrip(trip, nonCo2, data), [trip, nonCo2, data]);
  const { perPassenger, range, trace } = result;
  const { yearlyBudget, methodology } = data;
  const values = nonCo2Values(methodology);
  const current = nonCo2 ?? values.recommended;

  const mass = formatMass(perPassenger.total, locale);
  const { id: use, times, days } = budgetUse(perPassenger.total, yearlyBudget);
  const kind = t(trip.isReturn || trip.airports.length > 2 ? 'result.trip' : 'result.flight');
  const headline = t(`result.${use}`, {
    kind,
    times: formatRounded(times, locale),
    date: budgetDate(days, yearlyBudget.year, locale),
  });

  // The way there: a return repeats its flights.
  const wayThere = trace.filter(({ leg }) => leg !== undefined && leg < trip.airports.length - 1);
  const distance = formatNumber(Math.round(sumSteps(wayThere, 'greatCircle')), locale);

  const parts = [
    { id: 'combustion', value: perPassenger.combustion },
    { id: 'production', value: perPassenger.production },
    { id: 'nonCo2', value: perPassenger.nonCo2 },
  ] as const;

  const list = new Intl.ListFormat(locale);
  const assumed = trace.filter((step) => step.fallback).map((step) => AIRCRAFT_NAMES[step.value]!);
  const notes = [
    ...(assumed.length > 0
      ? [t('result.assumedAircraft', { aircraft: list.format(new Set(assumed)) })] : []),
    ...estimateNotes(result).map((key) => t(key)),
  ];

  // Read once: later changes of the address must not close it.
  const [isExplained] = useState(() => location.hash === '#explain');

  // The browser looked for this part of the link before the result was there.
  useEffect(() => {
    if (isExplained) {
      document.getElementById('explain')?.scrollIntoView();
    }
  }, []);

  /** The same next to the headline and to the budget itself. */
  function budgetHelp(id: string) {
    return (
      <Help id={id} label={t('help.budget')}>
        <p>{t('help.budgetText', { budget: formatMass(yearlyBudget.value, locale), year: String(yearlyBudget.year) })}</p>
        <p>{t('help.budgetDate')}</p>
        <SourceLinks locale={locale} ids={[yearlyBudget.source]} />
      </Help>
    );
  }

  return (
    <>
      <section id="result" class="rp-answer" aria-label={t('result.title')} aria-describedby="result-number result-headline" tabIndex={-1}>
        <div class="rp-answer-text">
          <div class="rp-with-help">
            <p id="result-number" class="rp-number" aria-live="polite">
              <strong>{mass}</strong> {t(trip.isReturn ? 'result.perPassengerReturn' : 'result.perPassenger')}
            </p>
            <Help id="help-number" label={t('help.number')}>
              <p>{t('help.numberText')}</p>
              <p>{t('help.co2e')}</p>
              {trip.passengers > 1 && <p>{t('help.all')}</p>}
              <SourceLinks locale={locale} ids={['routeprint-methodology']} />
            </Help>
          </div>
          <Analogy locale={locale} kg={perPassenger.total} passengers={trip.passengers} data={data} />
          {trip.passengers > 1 && (
            <p class="rp-group">{t('result.all', { count: String(trip.passengers), mass: formatMass(result.trip.total, locale) })}</p>
          )}
          <div class="rp-with-help">
            <h1 id="result-headline">{headline}</h1>
            {budgetHelp('help-headline')}
          </div>
          <p class="rp-hint">{t('result.co2e')}</p>
          <div class="rp-with-help">
            <p class="rp-range">
              {t('result.range', { range: formatMassRange(range.low, range.high, locale) })}
            </p>
            <Help id="help-range" label={t('help.range')}>
              <p>{t('help.rangeText')}</p>
              <SourceLinks locale={locale} ids={methodology.nonCo2.alternatives.map(({ source }) => source)} />
            </Help>
          </div>
        </div>
        <RouteMap
          locale={locale}
          codes={trip.airports}
          airports={data.reference.airports}
          route={trip.airports.map(placeOf).join(' → ')}
          caption={t(trip.isReturn ? 'map.captionReturn' : 'map.caption', { distance })}
          sources={trace.find(({ id }) => id === 'greatCircle')!.sources}
        />
      </section>
      <div class="rp-columns">
        <section class="rp-card rp-result" aria-labelledby="details-title">
          <h2 id="details-title" class="rp-sr">{t('result.details')}</h2>
          <BudgetYear locale={locale} year={yearlyBudget.year} days={days} label={headline} />
          <div class="rp-with-help">
            {t('result.budget', { budget: formatMass(yearlyBudget.value, locale), year: String(yearlyBudget.year) })}
            {budgetHelp('help-budget')}
          </div>

          <div class="rp-field">
            <div class="rp-label rp-with-help">
              <span id="non-co2">{t('result.nonCo2')}</span>
              <Help id="help-non-co2" label={t('help.nonCo2')}>
                <p>{t('help.nonCo2Text')}</p>
                <p>{t('help.nonCo2Values', {
                  recommended: formatNumber(values.recommended, locale), high: formatNumber(values.high, locale),
                })}</p>
                <SourceLinks locale={locale} ids={[methodology.nonCo2.source, ...methodology.nonCo2.alternatives.map(({ source }) => source)]} />
              </Help>
            </div>
            <div class="rp-seg" role="group" aria-labelledby="non-co2">
              {(['low', 'recommended', 'high'] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={current === values[id]}
                  onClick={() => onNonCo2(id === 'recommended' ? undefined : values[id])}
                >
                  {t(`nonCo2.${id}`)}
                </button>
              ))}
            </div>
          </div>

          <div class="rp-label rp-with-help">
            {t('result.parts')}
            <Help id="help-parts" label={t('help.parts')}>
              <p>{t('help.partsText')}</p>
              <SourceLinks locale={locale} ids={[methodology.fuelCo2.source, methodology.fuelWtt.source, methodology.nonCo2.source]} />
            </Help>
          </div>
          <div class="rp-bar" aria-hidden="true">
            {parts.map(({ id, value }) => (
              <div key={id} class={`rp-part-${id}`} style={{ width: `${value / perPassenger.total * 100}%` }} />
            ))}
          </div>
          <ul class="rp-legend">
            {parts.map(({ id, value }) => (
              <li key={id}><i class={`rp-part-${id}`} />{t(`part.${id}`)} <b>{formatMass(value, locale)}</b></li>
            ))}
            <li class="rp-with-help">
              <span><i />{t('part.lifeCycle')}</span>
              <Help id="help-life-cycle" label={t('help.lifeCycle')}><p>{t('help.lifeCycleText')}</p></Help>
            </li>
          </ul>
          {notes.map((note) => <p key={note} class="rp-hint">{note}</p>)}

          <div class="rp-actions">
            <AddFlight key={`${legsText(trip)} ${trip.cabin}`} locale={locale} trip={trip} />
            <Share
              locale={locale}
              link={linkTo(trip)}
              codes={trip.airports}
              airports={data.reference.airports}
              texts={{
                // The codes are on the globe.
                route: trip.airports.map((code) => placeOf(code).replace(/ \([A-Z]{3}\)$/, '')).join(trip.isReturn ? ' ⇄ ' : ' → '),
                mass,
                scope: `${t(trip.isReturn ? 'result.perPassengerReturn' : 'result.perPassenger')} · ${t(`cabin.${trip.cabin}`)}`,
                range: [
                  t('share.range', { range: formatMassRange(range.low, range.high, locale) }),
                  ...(current === values.recommended ? []
                    : [t(current === values.low ? 'share.lowNonCo2' : 'share.highNonCo2')]),
                ].join(' · '),
                headline,
              }}
            />
          </div>
          <details id="explain" class="rp-explain" open={isExplained}>
            <summary>{t('result.explain')}</summary>
            <Calculation locale={locale} trip={trip} result={result} />
          </details>
        </section>
        <div class="rp-side">
          {!isEditing && (
            <Levers
              locale={locale}
              trip={trip}
              nonCo2={nonCo2}
              result={result}
              data={data}
              placeOf={placeOf}
              linkTo={linkTo}
              onTry={onTry}
            />
          )}
          <Comparisons
            locale={locale}
            kind={kind}
            kg={perPassenger.total}
            passengers={trip.passengers}
            data={data}
          />
        </div>
      </div>
    </>
  );
}
