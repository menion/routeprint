import { useState } from 'preact/hooks';
import { changeFlights, flightKey, mergeFlights, toFlights } from '../flights';
import { useTranslations } from '../i18n';
import type { TripInput } from '../trip';
import DateField from './DateField';
import { useFocusNext } from './useFocusNext';

interface Props {
  locale: string;
  trip: TripInput;
}

/** Today where the visitor is, which can be another day than in UTC. */
function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** Puts the flights of a trip into "My flights", once their dates are known. */
export default function AddFlight({ locale, trip }: Props) {
  const { t } = useTranslations(locale);
  const [isOpen, setIsOpen] = useState(false);
  const [wayThere, setWayThere] = useState('');
  /** Until it is changed, the way back follows the way there. */
  const [chosenBack, setChosenBack] = useState<string>();
  const wayBack = chosenBack ?? wayThere;
  const [message, setMessage] = useState('');
  const [isAdded, setIsAdded] = useState(false);

  const focusNext = useFocusNext();

  function toggle(isShown: boolean): void {
    setIsOpen(isShown);
    setWayThere(today());
    setChosenBack(undefined);
    setMessage('');
    setIsAdded(false);
    focusNext.current = isShown ? 'flight-date' : 'add-flight';
  }

  function add(event: Event): void {
    event.preventDefault();
    const flights = toFlights(trip, [wayThere, wayBack]);
    // A trip back to where it starts, and return: both ways are the same flights.
    if (new Set(flights.map(flightKey)).size < flights.length) {
      setMessage(t('add.sameDay'));
      return;
    }
    let added = 0;
    const isStored = changeFlights((list) => {
      const merged = mergeFlights(list, flights);
      added = merged.length - list.length;
      return merged;
    });
    if (!isStored) {
      setMessage(t('add.failed'));
      return;
    }
    toggle(false);
    setIsAdded(true);
    focusNext.current = 'show-flights';
    setMessage(added === flights.length ? t('add.done') : [
      t('flights.imported', { count: String(added) }),
      t('flights.importKnown', { count: String(flights.length - added) }),
    ].join(' '));
  }

  return (
    <div class="rp-add-flight">
      <span role="status">
        {message}
        {isAdded && <> <a id="show-flights" href={`/${locale}/my-flights`}>{t('add.show')}</a></>}
      </span>
      {isOpen ? (
        <form class="rp-date-form" aria-label={t('add.button')} onSubmit={add}>
          <DateField
            id="flight-date"
            label={t(trip.isReturn ? 'add.dateThere' : 'add.date')}
            value={wayThere}
            onChange={setWayThere}
          />
          {trip.isReturn && (
            <DateField
              id="flight-date-back"
              label={t('add.dateBack')}
              value={wayBack}
              {...(wayThere ? { min: wayThere } : {})}
              onChange={setChosenBack}
            />
          )}
          <div class="rp-form-buttons">
            <button class="rp-btn rp-btn-ghost" type="button" onClick={() => toggle(false)}>{t('form.cancel')}</button>
            <button class="rp-btn" type="submit">{t('add.submit')}</button>
          </div>
          <p class="rp-hint">{t('add.hint')}</p>
        </form>
      ) : (
        <button id="add-flight" class="rp-btn rp-btn-ghost" type="button" onClick={() => toggle(true)}>{t('add.button')}</button>
      )}
    </div>
  );
}
