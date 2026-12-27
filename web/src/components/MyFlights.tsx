import { useEffect, useLayoutEffect, useMemo, useState } from 'preact/hooks';
import { loadAirportLabels } from '../airports';
import { budgetDate, budgetUse } from '../budget';
import { calculateTrip, estimateNotes, loadCalculationData } from '../calculation';
import type { CalculationData } from '../calculation';
import {
  changeFlights, flightKey, loadFlights, mergeFlights, parseFlights, serializeFlights, tripOf,
} from '../flights';
import type { Flight } from '../flights';
import { formatMass, formatMassRange, formatNumber, toTwoFigures } from '../format';
import { useTranslations } from '../i18n';
import type { MessageKey } from '../i18n';
import { AIRCRAFT_NAMES, tripUrl } from '../trip';
import { DATA_VERSION, METHODOLOGY_VERSION } from '../versions';
import BudgetYear from './BudgetYear';
import DateField from './DateField';
import Help from './Help';
import SourceLinks from './SourceLinks';
import { useFocusNext } from './useFocusNext';

type Totals = Record<'total' | 'low' | 'high', number>;

interface Footprint extends Totals {
  /** What makes it a rougher estimate than usual. */
  notes: MessageKey[];
}

/** One person's footprint of a flight; undefined when the current data cannot calculate it. */
function footprintOf(flight: Flight, data: CalculationData): Footprint | undefined {
  const trip = tripOf(flight);
  if (!trip?.airports.every((code) => Object.hasOwn(data.reference.airports, code))) {
    return undefined;
  }
  const result = calculateTrip(trip, undefined, data);
  const { perPassenger, range } = result;
  return { total: perPassenger.total, low: range.low, high: range.high, notes: estimateNotes(result) };
}

/** The flights kept in this browser, by year, each year compared with the climate budget. */
export default function MyFlights({ locale }: { locale: string }) {
  const { t } = useTranslations(locale);
  const [flights, setFlights] = useState<Flight[]>();
  const [isBlocked, setIsBlocked] = useState(false);
  const [data, setData] = useState<CalculationData>();
  const [hasFailed, setHasFailed] = useState(false);
  const [labels, setLabels] = useState<Map<string, string>>();
  const [edited, setEdited] = useState<{ key: string; date: string }>();
  const [message, setMessage] = useState('');
  const [deleted, setDeleted] = useState<Flight>();

  useLayoutEffect(() => {
    function read(): void {
      const stored = loadFlights();
      setFlights(stored ?? []);
      setIsBlocked(!stored);
    }
    read();
    // Another tab changed them.
    window.addEventListener('storage', read);
    // Some browsers do not tell a page that comes back with the Back button.
    window.addEventListener('pageshow', read);
    return () => {
      window.removeEventListener('storage', read);
      window.removeEventListener('pageshow', read);
    };
  }, []);

  async function load(): Promise<void> {
    setHasFailed(false);
    try {
      setData(await loadCalculationData(METHODOLOGY_VERSION, DATA_VERSION));
    } catch {
      setHasFailed(true);
    }
  }

  const hasFlights = flights !== undefined && flights.length > 0;
  useEffect(() => {
    if (hasFlights && !data) {
      void load();
    }
  }, [hasFlights]);

  // Only for the names, the totals do not wait for them; another change is a chance to try again.
  const isNaming = hasFlights && !labels && (data !== undefined || hasFailed);
  useEffect(() => {
    if (isNaming) {
      loadAirportLabels(locale).then(setLabels, () => undefined);
    }
  }, [isNaming, flights]);

  function retry(): void {
    focusNext.current = 'my-flights-title';
    void load();
  }

  const focusNext = useFocusNext();

  const years = useMemo(() => {
    const byYear = new Map<number, Flight[]>();
    flights?.forEach((flight) => {
      const year = Number(flight.date.slice(0, 4));
      byYear.set(year, [...byYear.get(year) ?? [], flight]);
    });
    return [...byYear].map(([year, ofYear]) => {
      const rows = ofYear.map((flight) => ({ flight, footprint: data && footprintOf(flight, data) }));
      const sum = (id: keyof Totals) => rows.reduce((kg, { footprint }) => kg + (footprint?.[id] ?? 0), 0);
      return { year, rows, total: sum('total'), low: sum('low'), high: sum('high') };
    });
  }, [flights, data]);
  // CO₂e is explained once, with the first number.
  const firstYear = years.find(({ total }) => total > 0)?.year;

  /** False when the browser did not store the change. */
  function change(changeList: (list: Flight[]) => Flight[]): boolean {
    const changed = changeFlights(changeList);
    if (changed) {
      setDeleted(undefined);
      setFlights(changed);
      setMessage('');
      return true;
    }
    setMessage(t('add.failed'));
    return false;
  }

  function without(flight: Flight) {
    return (list: Flight[]) => list.filter((other) => flightKey(other) !== flightKey(flight));
  }

  function remove(flight: Flight): void {
    if (change(without(flight))) {
      setMessage(t('flights.deleted'));
      setDeleted(flight);
      focusNext.current = 'undo-delete';
    }
  }

  function restore(flight: Flight): void {
    if (change((list) => [...list, flight])) {
      focusNext.current = `edit-${flightKey(flight)}`;
    }
  }

  /** An answer to an earlier try would look like one to the next; Undo stays. */
  function clearMessage(): void {
    if (!deleted) {
      setMessage('');
    }
  }

  function closeEdit(flight: Flight): void {
    setEdited(undefined);
    focusNext.current = `edit-${flightKey(flight)}`;
  }

  function saveDate(event: Event, flight: Flight): void {
    event.preventDefault();
    const moved = { ...flight, date: edited!.date };
    let isTaken = false;
    const isStored = change((list) => {
      const others = without(flight)(list);
      isTaken = others.some((other) => flightKey(other) === flightKey(moved));
      // Both would become one, and a flight would be lost.
      return isTaken ? list : [...others, moved];
    });
    if (isTaken) {
      setMessage(t('flights.sameDay'));
    } else if (isStored) {
      closeEdit(moved);
    }
  }

  function exportFile(): void {
    const url = URL.createObjectURL(new Blob([serializeFlights(flights!)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'routeprint-flights.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importFile(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    let read: ReturnType<typeof parseFlights>;
    try {
      read = parseFlights(await file.text());
    } catch {
      setDeleted(undefined);
      setMessage(t('flights.importFailed'));
      return;
    } finally {
      // Choosing the same file again must count as a change.
      input.value = '';
    }
    let added = 0;
    const isStored = change((list) => {
      const merged = mergeFlights(list, read.flights);
      added = merged.length - list.length;
      return merged;
    });
    if (isStored) {
      setMessage([
        t('flights.imported', { count: String(added) }),
        ...(added < read.flights.length
          ? [t('flights.importKnown', { count: String(read.flights.length - added) })] : []),
        ...(read.unreadable > 0
          ? [t('flights.importUnreadable', { count: String(read.unreadable) })] : []),
      ].join(' '));
    }
  }

  function headline(year: number, kg: number): { text: string; days: number } {
    const { yearlyBudget } = data!;
    const { id, times, days } = budgetUse(kg, yearlyBudget);
    return {
      days,
      text: t(`flights.${id}`, {
        year: String(year),
        times: formatNumber(toTwoFigures(times), locale),
        date: budgetDate(days, yearlyBudget.year, locale),
      }),
    };
  }

  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  const dayFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });

  function row({ flight, footprint }: (typeof years)[number]['rows'][number]) {
    const key = flightKey(flight);
    const trip = tripOf(flight);
    const day = dayFormat.format(new Date(flight.date));
    const places = trip?.airports.map((code) => labels?.get(code) ?? code);
    const route = places?.join(trip!.isReturn ? ' ⇄ ' : ' → ') ?? flight.legs;
    const name = `${route}, ${dateFormat.format(new Date(flight.date))}`;
    return (
      <li key={key}>
        <time dateTime={flight.date}>{day}</time>
        <div class="rp-flight-route">
          {trip && footprint ? <a href={tripUrl(locale, trip)}>{route}</a> : route}
          <span>{[
            t(`cabin.${flight.cabin}`), ...(trip?.aircraft ? [AIRCRAFT_NAMES[trip.aircraft]!] : []),
          ].join(' · ')}</span>
          {footprint?.notes.map((note) => <span key={note}>{t(note)}</span>)}
          {data && !footprint && <span class="rp-error">{t('flights.notCalculated')}</span>}
        </div>
        <b>{footprint ? formatMass(footprint.total, locale) : '–'}</b>
        {edited?.key === key ? (
          <form class="rp-date-form" aria-label={t('flights.editOf', { name })} onSubmit={(event) => saveDate(event, flight)}>
            <DateField id="edit-date" label={t('add.date')} value={edited.date} onChange={(date) => {
              setEdited({ key, date });
              clearMessage();
            }} />
            <button class="rp-btn" type="submit">{t('flights.save')}</button>
            <button class="rp-btn rp-btn-ghost" type="button" onClick={() => {
              clearMessage();
              closeEdit(flight);
            }}>{t('form.cancel')}</button>
          </form>
        ) : (
          <div class="rp-flight-actions">
            <button
              id={`edit-${key}`}
              class="rp-link-btn"
              type="button"
              aria-label={t('flights.editOf', { name })}
              onClick={() => {
                setEdited({ key, date: flight.date });
                clearMessage();
                focusNext.current = 'edit-date';
              }}
            >
              {t('flights.edit')}
            </button>
            <button class="rp-link-btn" type="button" aria-label={t('flights.deleteOf', { name })} onClick={() => remove(flight)}>
              {t('flights.delete')}
            </button>
          </div>
        )}
      </li>
    );
  }

  if (!flights) {
    return (
      <section class="rp-card rp-message rp-loading">
        <p role="status">{t('flights.loading')}</p>
        <p class="rp-note rp-late">{t('planner.notStarted')}</p>
      </section>
    );
  }

  return (
    <>
      <div class={message ? 'rp-flights-status' : 'rp-sr'} role="status">
        {message}
        {deleted && (
          <button id="undo-delete" class="rp-link-btn" type="button" onClick={() => restore(deleted)}>{t('flights.undo')}</button>
        )}
      </div>
      {isBlocked && <p class="rp-note" role="alert">{t('flights.blocked')}</p>}
      {hasFlights && !data && !hasFailed && (
        <section class="rp-card rp-message rp-loading">
          <p role="status">{t('planner.loading')}</p>
        </section>
      )}
      {hasFlights && hasFailed && (
        <section class="rp-card rp-message" role="alert">
          <p>{t('planner.failed')}</p>
          <button class="rp-btn" type="button" onClick={retry}>{t('planner.retry')}</button>
        </section>
      )}
      {!hasFlights && !isBlocked && (
        <section class="rp-card rp-message">
          <p>{t('flights.empty')}</p>
          <a class="rp-btn" href={`/${locale}/flight`}>{t('flights.start')}</a>
        </section>
      )}
      {(data || hasFailed) && years.map(({ year, rows, total, low, high }) => {
        const use = data && total > 0 ? headline(year, total) : undefined;
        return (
          <section key={year} class="rp-card rp-flight-year" aria-labelledby={`year-${year}`}>
            <h2 id={`year-${year}`}>{year}</h2>
            {use && (
              <>
                <div class="rp-with-help">
                  <p class="rp-number"><strong>{formatMass(total, locale)}</strong> {t('flights.total')}</p>
                  <Help id={`help-total-${year}`} label={t('help.number')}>
                    <p>{t('flights.totalText')}</p>
                    <p>{t('help.co2e')}</p>
                    <SourceLinks locale={locale} ids={['routeprint-methodology']} />
                  </Help>
                </div>
                {year === firstYear && <p class="rp-hint">{t('result.co2e')}</p>}
                <div class="rp-with-help">
                  <p class="rp-range">{t('result.range', { range: formatMassRange(low, high, locale) })}</p>
                  <Help id={`help-range-${year}`} label={t('help.range')}>
                    <p>{t('help.rangeText')}</p>
                    <SourceLinks locale={locale} ids={data!.methodology.nonCo2.alternatives.map(({ source }) => source)} />
                  </Help>
                </div>
                <div class="rp-with-help">
                  <p>{use.text}</p>
                  <Help id={`help-budget-${year}`} label={t('help.budget')}>
                    <p>{t('flights.aboutBudget', {
                      budget: formatMass(data!.yearlyBudget.value, locale), year: String(data!.yearlyBudget.year),
                    })}</p>
                    <p>{t('flights.budgetDate')}</p>
                    <SourceLinks locale={locale} ids={[data!.yearlyBudget.source]} />
                  </Help>
                </div>
                <BudgetYear locale={locale} year={data!.yearlyBudget.year} days={use.days} label={use.text} />
              </>
            )}
            <ul class="rp-flight-list">{rows.map(row)}</ul>
          </section>
        );
      })}
      {hasFlights && data && (
        <section class="rp-card rp-flights-about" aria-labelledby="flights-about">
          <h2 id="flights-about">{t('flights.about')}</h2>
          <p>{t('flights.aboutNumbers')}</p>
          <SourceLinks locale={locale} ids={['routeprint-methodology']} />
        </section>
      )}
      {!isBlocked && (
        <section class="rp-card rp-flights-about" aria-labelledby="flights-keep">
          <h2 id="flights-keep">{t('flights.keep')}</h2>
          <p>{t('flights.keepText')}</p>
          <div class="rp-flights-files">
            {hasFlights && <button class="rp-btn" type="button" onClick={exportFile}>{t('flights.export')}</button>}
            <button class="rp-btn rp-btn-ghost" type="button" onClick={() => document.getElementById('import-file')!.click()}>{t('flights.import')}</button>
            <input id="import-file" type="file" accept=".json,application/json" hidden onChange={(event) => void importFile(event.currentTarget)} />
          </div>
        </section>
      )}
    </>
  );
}
