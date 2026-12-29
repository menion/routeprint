import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { afterPaint } from '../afterPaint';
import { loadAirportLabels } from '../airports';
import { loadCalculationData, nonCo2Values } from '../calculation';
import type { CalculationData } from '../calculation';
import { useTranslations } from '../i18n';
import { AIRCRAFT_NAMES, parseTripLink, tripUrl } from '../trip';
import type { TripInput, TripLink } from '../trip';
import {
  DATA_VERSION, DATA_VERSIONS, METHODOLOGY_VERSION, METHODOLOGY_VERSIONS,
} from '../versions';
import Result from './Result';
import TripForm from './TripForm';

/** Shows the result of the trip in the address bar, which always holds a link to it. */
export default function Planner({ locale }: { locale: string }) {
  const { t } = useTranslations(locale);
  const [link, setLink] = useState<TripLink>();
  const [data, setData] = useState<CalculationData>();
  const [hasFailed, setHasFailed] = useState(false);
  /** Link of the trip whose form is open; other changes to the address leave the form alone. */
  const [editedTrip, setEditedTrip] = useState<string>();
  const isEditing = editedTrip !== undefined;
  const [labels, setLabels] = useState<Map<string, string>>();

  function readLink(): void {
    const next = parseTripLink(location.search);
    setLink(next);
    setEditedTrip((current) => current === tripUrl(locale, next.trip) ? current : undefined);
  }

  useLayoutEffect(() => {
    readLink();
    window.addEventListener('popstate', readLink);
    return () => window.removeEventListener('popstate', readLink);
  }, []);

  // Opening and closing the form replaces the focused button, so the focus moves along.
  const wasEditing = useRef(false);
  useLayoutEffect(() => {
    if (isEditing !== wasEditing.current) {
      document.getElementById(isEditing ? 'trip-from' : 'edit-trip')?.focus();
      wasEditing.current = isEditing;
    }
  }, [isEditing]);

  // The first result and a retry replace the focused control too, but only once the data is there.
  const isFocusLost = useRef(false);
  useLayoutEffect(() => {
    const result = document.getElementById('result');
    if (isFocusLost.current && result) {
      if (document.activeElement === document.body) {
        result.focus();
      }
      isFocusLost.current = false;
    }
  });

  const methodology = link?.methodology;
  const dataVersion = link?.data;
  const isKnownVersion = !link || (METHODOLOGY_VERSIONS.includes(link.methodology)
    && DATA_VERSIONS.includes(link.data));

  async function load(): Promise<void> {
    setHasFailed(false);
    try {
      setData(await loadCalculationData(methodology!, dataVersion!));
    } catch {
      setHasFailed(true);
    }
  }

  useEffect(() => {
    if (methodology && dataVersion && isKnownVersion) {
      void load();
    }
  }, [methodology, dataVersion, isKnownVersion]);

  const hasTrip = link !== undefined && link.trip.airports.length > 0;

  // Only for the city names, the result does not wait for them or need them.
  const isNaming = hasTrip && data !== undefined && !labels;
  useEffect(() => {
    if (isNaming) {
      afterPaint().then(() => loadAirportLabels(locale)).then(setLabels, () => undefined);
    }
    // After a failed load, every change of the trip or the form is a chance to try again.
  }, [isNaming, link, isEditing]);

  const isNonCo2Known = link !== undefined && data !== undefined && (link.nonCo2 === undefined
    || Object.values(nonCo2Values(data.methodology)).includes(link.nonCo2));
  const isValid = useMemo(() => {
    if (!link || !data) {
      return false;
    }
    return link.isValid && isNonCo2Known
      && link.trip.airports.every((code) => Object.hasOwn(data.reference.airports, code));
  }, [link, data, isNonCo2Known]);

  /** Link to a trip in the versions of the current link, so that both results can be compared. */
  function linkTo(trip: TripInput, nonCo2: number | undefined): string {
    return tripUrl(locale, trip, { nonCo2, methodology: link!.methodology, data: link!.data });
  }

  function show(url: string, isNewEntry: boolean): void {
    // Without a trip there is nothing to come back to.
    if (isNewEntry && hasTrip && url !== location.pathname + location.search) {
      history.pushState(null, '', url);
    } else {
      history.replaceState(null, '', url + location.hash);
    }
    readLink();
  }

  function retry(): void {
    isFocusLost.current = true;
    void load();
  }

  function submit(trip: TripInput): void {
    isFocusLost.current = !isEditing;
    setEditedTrip(undefined);
    // Before the data is there the value cannot be checked, isValid does it later.
    show(tripUrl(locale, trip, { nonCo2: isNonCo2Known || !data ? link!.nonCo2 : undefined }), true);
    // Without a trip a failed load was not shown yet.
    if (hasFailed) {
      void load();
    }
  }

  function tryLever(trip: TripInput): void {
    show(linkTo(trip, link!.nonCo2), true);
    // The chosen change is no longer in the list, and the new result may be out of sight.
    const result = document.getElementById('result')!;
    // focus() would center the result, which is taller than a small screen, and hide the number.
    result.focus({ preventScroll: true });
    const { top } = result.getBoundingClientRect();
    if (top < 0 || top >= window.innerHeight) {
      result.scrollIntoView();
    }
  }

  // Pins the versions and tidies up a link typed by hand.
  useEffect(() => {
    if (link && data && isValid && hasTrip) {
      const nonCo2 = link.nonCo2 === data.methodology.nonCo2.value ? undefined : link.nonCo2;
      const url = linkTo(link.trip, nonCo2);
      if (url !== location.pathname + location.search) {
        history.replaceState(null, '', url + location.hash);
        readLink();
      }
    }
  }, [link, data, isValid, hasTrip]);

  const placeOf = (code: string): string => labels?.get(code) ?? code;
  const places = link?.trip.airports.map(placeOf) ?? [];
  const route = places.join(link?.trip.isReturn ? ' ⇄ ' : ' → ');
  const isResult = hasTrip && isValid;

  useEffect(() => {
    document.title = `${isResult ? route : t('planner.pageTitle')} – ${t('site.name')}`;
  }, [isResult, route]);

  if (!isKnownVersion) {
    // Everything else stays as sent, so that a damaged part is still reported.
    const current = new URLSearchParams(location.search);
    current.set('m', METHODOLOGY_VERSION);
    current.set('d', DATA_VERSION);
    return (
      <section class="rp-card rp-message">
        <h1>{t('planner.title')}</h1>
        <p>
          {[methodology, dataVersion].includes('?')
            ? t('planner.unreadableVersion')
            : t('planner.unknownVersion', { methodology: methodology!, data: dataVersion! })}
        </p>
        <a class="rp-btn" href={`?${current}`}>{t('planner.useCurrent')}</a>
      </section>
    );
  }
  if (hasFailed && hasTrip) {
    return (
      <section class="rp-card rp-message" role="alert">
        <h1>{t('planner.title')}</h1>
        <p>{t('planner.failed')}</p>
        <button class="rp-btn" type="button" onClick={retry}>{t('planner.retry')}</button>
      </section>
    );
  }
  if (!link || (!data && hasTrip)) {
    return (
      <section class="rp-card rp-message rp-loading">
        <h1>{t('planner.title')}</h1>
        <p role="status">{t('planner.loading')}</p>
        {!link && <p class="rp-note rp-late">{t('planner.notStarted')}</p>}
      </section>
    );
  }

  const { trip, nonCo2 } = link;
  const details = [
    t(trip.isReturn ? 'form.return' : 'form.oneWay'),
    t(`cabin.${trip.cabin}`),
    t('planner.passengers', { count: String(trip.passengers) }),
    ...(trip.aircraft ? [AIRCRAFT_NAMES[trip.aircraft]!] : []),
  ];
  return (
    <>
      {isResult && !isEditing && (
        <section class="rp-card rp-summary" aria-label={t('form.title')}>
          <p><strong>{route}</strong><span>{details.join(' · ')}</span></p>
          <button id="edit-trip" class="rp-btn rp-btn-ghost" type="button" onClick={() => setEditedTrip(tripUrl(locale, trip))}>{t('planner.edit')}</button>
        </section>
      )}
      {(!isResult || isEditing) && (
        <>
          {!isResult && <h1 class="rp-planner-title">{t('planner.title')}</h1>}
          {!isResult && (hasTrip || !link.isValid) && <p class="rp-note" role="alert">{t('planner.invalid')}</p>}
          <TripForm
            // The form reads the address bar once, so another trip needs a new one.
            key={isResult ? tripUrl(locale, trip) : location.search}
            locale={locale}
            submitLabel={t(isResult ? 'planner.update' : 'form.submit')}
            onSubmit={submit}
            {...(isEditing ? { onCancel: () => setEditedTrip(undefined) } : {})}
          />
        </>
      )}
      {isResult && (
        <Result
          locale={locale}
          trip={trip}
          nonCo2={nonCo2}
          data={data!}
          isEditing={isEditing}
          onNonCo2={(value) => show(linkTo(trip, value), false)}
          placeOf={placeOf}
          linkTo={(other) => linkTo(other, nonCo2)}
          onTry={tryLever}
        />
      )}
    </>
  );
}
