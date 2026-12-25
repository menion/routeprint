import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { loadAirports, resolveAirport } from '../airports';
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
  const latest = useRef({ places, route, isReturn, cabin, passengers, aircraft });
  latest.current = { places, route, isReturn, cabin, passengers, aircraft };

  async function load(): Promise<Airport[] | undefined> {
    try {
      const loaded = await loadAirports(locale);
      setAirports(loaded);
      setHasLoadFailed(false);
      return loaded;
    } catch {
      setHasLoadFailed(true);
      return undefined;
    }
  }

  function setPlace(place: Place, value: AirportValue): void {
    setPlaces((current) => ({ ...current, [place]: value }));
    setErrors({});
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
    const loaded = await load();
    if (!loaded) {
      return;
    }
    const trip = latest.current;
    const resolved = { ...trip.places };
    const found: Partial<Record<Place, MessageKey>> = {};
    trip.route.forEach((place, i) => {
      const airport = !resolved[place].code && resolveAirport(loaded, resolved[place].text);
      if (airport) {
        resolved[place] = { text: airport.label, code: airport.code };
      }
      if (!resolved[place].code) {
        found[place] = 'form.chooseAirport';
      } else if (i > 0 && resolved[place].code === resolved[trip.route[i - 1]!].code) {
        found[place] = 'form.sameAirport';
      }
    });
    setPlaces(resolved);
    setErrors(found);
    const firstWrong = trip.route.find((place) => found[place]);
    if (firstWrong) {
      focusNext.current = `trip-${firstWrong}`;
      return;
    }
    location.assign(tripUrl(locale, {
      airports: trip.route.map((place) => resolved[place].code!),
      isReturn: trip.isReturn,
      cabin: trip.cabin,
      passengers: trip.passengers,
      aircraft: trip.aircraft || undefined,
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
        <button class="rp-btn" type="submit" disabled={!isReady}>{t('form.submit')}</button>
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
    </form>
  );
}
