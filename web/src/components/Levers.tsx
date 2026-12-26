import type { Result } from '@routeprint/engine';
import { useMemo } from 'preact/hooks';
import { estimateNotes } from '../calculation';
import type { CalculationData } from '../calculation';
import { formatChange, formatMass, formatNumber } from '../format';
import { useTranslations } from '../i18n';
import { aircraftTypes, tripLevers } from '../levers';
import type { Lever } from '../levers';
import { AIRCRAFT_NAMES } from '../trip';
import type { TripInput } from '../trip';
import Help from './Help';
import SourceLinks from './SourceLinks';

interface Props {
  locale: string;
  trip: TripInput;
  nonCo2: number | undefined;
  /** The result of the trip as it is. */
  result: Result;
  data: CalculationData;
  /** City and code of an airport. */
  placeOf: (code: string) => string;
  /** Link to the result of another trip. */
  linkTo: (trip: TripInput) => string;
  onTry: (trip: TripInput) => void;
}

/** What would change the footprint of this trip, each with its new value and why. */
export default function Levers({
  locale, trip, nonCo2, result, data, placeOf, linkTo, onTry,
}: Props) {
  const { t } = useTranslations(locale);
  const levers = useMemo(() => tripLevers(trip, nonCo2, result, data), [trip, nonCo2, result, data]);
  const either = new Intl.ListFormat(locale, { type: 'disjunction' });
  const all = new Intl.ListFormat(locale);

  function steps({ trace }: Result, id: string) {
    return trace.filter((step) => step.id === id);
  }

  function sum(of: Result, id: string): string {
    const total = steps(of, id).reduce((value, step) => value + Number(step.value), 0);
    return formatNumber(total, locale);
  }

  function aircraft(of: Result): string {
    return all.format(aircraftTypes(of).map((type) => AIRCRAFT_NAMES[type]!));
  }

  /** Seat area compared with economy, one value for each size of aircraft. */
  function seatSpaces(of: Result): string[] {
    return [...new Set(steps(of, 'cabinWeight').map((step) => {
      return formatNumber(Number(step.value), locale);
    }))];
  }

  function sources(of: Result, ...ids: string[]): string[] {
    return ids.flatMap((id) => steps(of, id).flatMap((step) => step.sources));
  }

  /** Skips the second click of a double-click, which would hit another change. */
  function tryOnce(event: MouseEvent, changed: TripInput): void {
    if (event.detail <= 1) {
      onTry(changed);
    }
  }

  /** Name, reasons and sources of a change. */
  function describe(lever: Lever): { name: string; reasons: string[]; sources: string[] } {
    const { id, result: changed } = lever;
    switch (id) {
      case 'cabinY':
      case 'cabinW':
      case 'cabinJ': {
        const spaces = seatSpaces(changed);
        const currentSpaces = seatSpaces(result);
        return {
          name: t(`cabin.${lever.trip.cabin}`),
          reasons: [
            t('lever.cabinText', {
              space: either.format(spaces), current: either.format(currentSpaces),
            }),
            ...(spaces.length > 1 || currentSpaces.length > 1 ? [t('lever.cabinSize')] : []),
          ],
          sources: sources(changed, 'cabinWeight'),
        };
      }
      case 'stop':
      case 'direct': {
        const distances = {
          km: sum(changed, 'flownDistance'), current: sum(result, 'flownDistance'),
        };
        const types = { aircraft: aircraft(changed), current: aircraft(result) };
        const place = id === 'stop' ? placeOf(lever.trip.airports[1]!) : '';
        return {
          name: t(`lever.${id}`, { place }),
          reasons: [
            t(`lever.${id}Text`),
            t(`lever.${id}${trip.isReturn ? 'Return' : 'OneWay'}`, distances),
            ...(types.aircraft === types.current ? [] : [t('lever.otherAircraft', types)]),
          ],
          sources: sources(changed, 'flownDistance', 'aircraft', 'fuelLto'),
        };
      }
      case 'newer':
      case 'typical':
        return {
          name: t(`lever.${id}`, { aircraft: aircraft(changed) }),
          reasons: [
            t('lever.fuel', {
              fuel: sum(changed, 'fuelPerPassenger'), current: sum(result, 'fuelPerPassenger'),
              aircraft: aircraft(changed), currentAircraft: aircraft(result),
            }),
            t(`lever.${id}Text`),
          ],
          sources: sources(changed, 'aircraft', 'fuelLto', 'weightedSeats'),
        };
      case 'return':
      case 'oneWay':
        return {
          name: t(`lever.${id}`),
          reasons: [t(`lever.${id}Text`)],
          sources: ['routeprint-methodology'],
        };
    }
  }

  const currentMass = formatMass(result.perPassenger.total, locale);
  const currentNotes = estimateNotes(result);
  return (
    <section class="rp-card" aria-labelledby="levers-title">
      <h2 id="levers-title" class="rp-side-title">{t('lever.title')}</h2>
      <ul class="rp-levers">
        {levers.map((lever) => {
          const { name, reasons, sources: ids } = describe(lever);
          const mass = formatMass(lever.result.perPassenger.total, locale);
          const notes = estimateNotes(lever.result).filter((key) => !currentNotes.includes(key));
          return (
            <li key={lever.id}>
              <div class="rp-with-help">
                {name}
                <Help id={`help-lever-${lever.id}`} label={t('lever.about', { name })}>
                  <p>{t('lever.compare', { mass, current: currentMass })}</p>
                  {mass === currentMass && <p>{t('lever.sameRounded')}</p>}
                  {reasons.map((reason) => <p key={reason}>{reason}</p>)}
                  {notes.map((key) => <p key={key}>{t(key)}</p>)}
                  <p><a href={`${linkTo(lever.trip)}#explain`}>{t('lever.more')}</a></p>
                  <SourceLinks locale={locale} ids={ids} />
                </Help>
              </div>
              <b>{mass}</b>
              <span class="rp-lever-change">{formatChange(lever.change, locale)}</span>
              <button class="rp-icon-btn" type="button" aria-label={t('lever.try', { name })} onClick={(event) => tryOnce(event, lever.trip)}>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="m6 3.5 4.5 4.5L6 12.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
            </li>
          );
        })}
      </ul>
      <p class="rp-hint">{t('lever.hint')}</p>
    </section>
  );
}
