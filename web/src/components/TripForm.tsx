import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { loadAirports, resolveAirport, searchAirports } from '../airports';
import type { Airport } from '../airports';
import { useTranslations } from '../i18n';
import type { MessageKey } from '../i18n';
import { AIRCRAFT_NAMES, CABIN_CODES, tripUrl } from '../trip';
import type { CabinCode } from '../trip';
import AirportInput from './AirportInput';
import type { AirportValue } from './AirportInput';

type Place = 'from' | 'stop' | 'to';

const MAX_PASSENGERS = 9;
const EMPTY: AirportValue = { text: '' };

/** The trip input; submitting it opens the planner. */
export default function TripForm({ locale }: { locale: string }) {
  const { t } = useTranslations(locale);
  const [places, setPlaces] = useState<Record<Place, AirportValue>>({
    from: EMPTY, stop: EMPTY, to: EMPTY,
  });
  const [hasStop, setHasStop] = useState(false);
  const [isReturn, setIsReturn] = useState(false);
  const [cabin, setCabin] = useState<CabinCode>('Y');
  const [passengers, setPassengers] = useState(1);
  const [hasAircraft, setHasAircraft] = useState(false);
  const [aircraft, setAircraft] = useState('');
  const [airports, setAirports] = useState<Airport[]>();
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasLoadFailed, setHasLoadFailed] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Place, MessageKey>>>({});

  // A control that appears or goes away moves the focus, otherwise keyboard users lose their place.
  const focusNext = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (focusNext.current) {
      document.getElementById(focusNext.current)?.focus();
      focusNext.current = null;
    }
  });

  // What was entered before this code ran, or restored by the browser, is only in the page.
  useLayoutEffect(() => {
    const read = (id: string) => (document.getElementById(id) as HTMLInputElement).value;
    const from = read('trip-from');
    const to = read('trip-to');
    setPlaces({ from: { text: from }, stop: EMPTY, to: { text: to } });
    setCabin(read('trip-cabin') as CabinCode);
    setPassengers(Number(read('trip-passengers')));
    setIsReady(true);
    if (from || to) {
      void load();
    }
  }, []);

  const route: Place[] = hasStop ? ['from', 'stop', 'to'] : ['from', 'to'];

  // Submitting may wait for the airports, and the form can change meanwhile.
  const trip = JSON.stringify({ places, route, isReturn, cabin, passengers, aircraft });
  const latestTrip = useRef(trip);
  latestTrip.current = trip;

  async function load(): Promise<Airport[] | undefined> {
    setIsLoading(!airports);
    try {
      const loaded = await loadAirports(locale);
      setAirports(loaded);
      setHasLoadFailed(false);
      return loaded;
    } catch {
      setHasLoadFailed(true);
      return undefined;
    } finally {
      setIsLoading(false);
    }
  }

  function setPlace(place: Place, value: AirportValue): void {
    setPlaces((current) => ({ ...current, [place]: value }));
    setErrors((current) => {
      // Being the same as its neighbor depends on both fields.
      const others = Object.entries(current).filter(([other, error]) => {
        return other !== place && error !== 'form.sameAirport';
      });
      return Object.fromEntries(others);
    });
  }

  function toggleStop(isShown: boolean): void {
    setHasStop(isShown);
    setPlace('stop', EMPTY);
    focusNext.current = isShown ? 'trip-stop' : 'trip-add-stop';
  }

  function toggleAircraft(isShown: boolean): void {
    setHasAircraft(isShown);
    setAircraft('');
    focusNext.current = isShown ? 'trip-aircraft' : 'trip-add-aircraft';
  }

  async function submit(event: Event): Promise<void> {
    event.preventDefault();
    const focused = document.activeElement;
    setHasLoadFailed(false);
    setIsSubmitting(true);
    const loaded = await load();
    setIsSubmitting(false);
    // Someone who went on editing is not done with the trip.
    if (!loaded || latestTrip.current !== trip) {
      return;
    }
    const resolved = { ...places };
    const found: Partial<Record<Place, MessageKey>> = {};
    route.forEach((place, i) => {
      const { code, text } = resolved[place];
      const airport = !code && resolveAirport(loaded, text);
      if (airport) {
        resolved[place] = { text: airport.label, code: airport.code };
      }
      if (!resolved[place].code) {
        const hasMatches = text.trim().length < 2 || searchAirports(loaded, text, 1).length > 0;
        found[place] = hasMatches ? 'form.chooseAirport' : 'form.noMatch';
      } else if (i > 0 && resolved[place].code === resolved[route[i - 1]!].code) {
        found[place] = 'form.sameAirport';
      }
    });
    setPlaces(resolved);
    setErrors(found);
    const firstWrong = route.find((place) => found[place]);
    if (firstWrong) {
      if (document.activeElement === focused) {
        focusNext.current = `trip-${firstWrong}`;
      }
      return;
    }
    location.assign(tripUrl(locale, {
      airports: route.map((place) => resolved[place].code!),
      isReturn, cabin, passengers, aircraft: aircraft || undefined,
    }));
  }

  function airportInput(place: Place) {
    const error = errors[place];
    return (
      <AirportInput
        key={place}
        id={`trip-${place}`}
        label={t(`form.${place}`)}
        locale={locale}
        value={places[place]}
        airports={airports}
        isLoading={isLoading}
        error={error && t(error)}
        onChange={(value) => {
          setPlace(place, value);
          // The focus came before this code ran, or the first load failed.
          void load();
        }}
        onFocus={() => void load()}
      />
    );
  }

  return (
    <form class="rp-card" aria-label={t('form.title')} noValidate onSubmit={(event) => void submit(event)}>
      <div class="rp-form-main">
        {airportInput('from')}
        {hasStop && (
          <div class="rp-removable">
            {airportInput('stop')}
            <button class="rp-icon-btn" type="button" aria-label={t('form.removeStop')} onClick={() => toggleStop(false)}>×</button>
          </div>
        )}
        {airportInput('to')}
        <button class="rp-btn" type="submit" disabled={!isReady}>
          {t(isSubmitting ? 'form.loading' : 'form.submit')}
        </button>
      </div>
      {hasLoadFailed && <p class="rp-error" role="alert">{t('form.loadFailed')}</p>}
      <div class="rp-form-links">
        {!hasStop && (
          <button id="trip-add-stop" class="rp-link-btn" type="button" onClick={() => toggleStop(true)}>{t('form.addStop')}</button>
        )}
        {!hasAircraft && (
          <button id="trip-add-aircraft" class="rp-link-btn" type="button" onClick={() => toggleAircraft(true)}>{t('form.addAircraft')}</button>
        )}
      </div>
      <div class="rp-form-sub">
        <div class="rp-field">
          <span class="rp-label" id="trip-type">{t('form.type')}</span>
          <div class="rp-seg" role="group" aria-labelledby="trip-type">
            <button type="button" aria-pressed={!isReturn} onClick={() => setIsReturn(false)}>{t('form.oneWay')}</button>
            <button type="button" aria-pressed={isReturn} onClick={() => setIsReturn(true)}>{t('form.return')}</button>
          </div>
        </div>
        <div class="rp-field">
          <label for="trip-cabin">{t('form.cabin')}</label>
          <select id="trip-cabin" class="rp-input" value={cabin} onChange={(event) => setCabin(event.currentTarget.value as CabinCode)}>
            {CABIN_CODES.map((code) => <option key={code} value={code}>{t(`cabin.${code}`)}</option>)}
          </select>
        </div>
        <div class="rp-field">
          <label for="trip-passengers">{t('form.passengers')}</label>
          <select id="trip-passengers" class="rp-input" value={passengers} onChange={(event) => setPassengers(Number(event.currentTarget.value))}>
            {Array.from({ length: MAX_PASSENGERS }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
        </div>
        {hasAircraft && (
          <div class="rp-removable">
            <div class="rp-field">
              <label for="trip-aircraft">{t('form.aircraft')}</label>
              <select id="trip-aircraft" class="rp-input" value={aircraft} onChange={(event) => setAircraft(event.currentTarget.value)}>
                <option value="">{t('form.typicalAircraft')}</option>
                {Object.entries(AIRCRAFT_NAMES).map(([icao, name]) => <option key={icao} value={icao}>{name}</option>)}
              </select>
            </div>
            <button class="rp-icon-btn" type="button" aria-label={t('form.removeAircraft')} onClick={() => toggleAircraft(false)}>×</button>
          </div>
        )}
      </div>
      {/* Shown by CSS after a few seconds, when this code still did not run. */}
      {!isReady && <p class="rp-note rp-late">{t('form.notStarted')}</p>}
    </form>
  );
}
