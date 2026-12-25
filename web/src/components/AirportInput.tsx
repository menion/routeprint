import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { resolveAirport, searchAirports } from '../airports';
import type { Airport } from '../airports';
import { useTranslations } from '../i18n';

/** What the field shows, with the airport code once it stands for one. */
export interface AirportValue {
  text: string;
  code?: string;
}

interface Props {
  id: string;
  label: string;
  locale: string;
  value: AirportValue;
  /** Undefined until the search data is loaded. */
  airports: Airport[] | undefined;
  isLoading: boolean;
  error: string | undefined;
  onChange: (value: AirportValue) => void;
  onFocus: () => void;
}

/** Text field with airport suggestions, following the ARIA combobox pattern. */
export default function AirportInput(
  { id, label, locale, value, airports, isLoading, error, onChange, onFocus }: Props,
) {
  const { t } = useTranslations(locale);
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  const isUnresolved = !value.code && value.text.trim().length > 1;
  const isSearching = isUnresolved && airports !== undefined;
  const isWaiting = isUnresolved && isOpen && isLoading;
  const matches = useMemo(() => {
    return isSearching ? searchAirports(airports, value.text) : [];
  }, [airports, isSearching, value.text]);
  const hasMatches = isOpen && matches.length > 0;
  // Stays after leaving the field: hiding it would move the controls below away from the pointer.
  const hasNoMatch = isSearching && matches.length === 0 && !error;

  useEffect(() => {
    list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  function choose(airport: Airport): void {
    onChange({ text: airport.label, code: airport.code });
    setIsOpen(false);
  }

  function handleKey(event: KeyboardEvent): void {
    if (event.isComposing) {
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (hasMatches) {
        const step = event.key === 'ArrowDown' ? 1 : -1;
        setActive((active + step + matches.length) % matches.length);
      } else {
        setIsOpen(true);
      }
    } else if (event.key === 'Enter' && hasMatches) {
      event.preventDefault();
      choose(matches[active]!);
    } else if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      setIsOpen(false);
    }
  }

  function handleBlur(): void {
    setIsOpen(false);
    const airport = !value.code && airports && resolveAirport(airports, value.text);
    if (airport) {
      choose(airport);
    }
  }

  return (
    <div class="rp-field">
      <label for={id}>{label}</label>
      <div class="rp-combobox">
        <input
          id={id}
          class="rp-input"
          type="text"
          role="combobox"
          autocomplete="off"
          spellcheck={false}
          placeholder={t('form.placeholder')}
          aria-autocomplete="list"
          aria-expanded={hasMatches}
          aria-controls={`${id}-list`}
          aria-activedescendant={hasMatches ? `${id}-${matches[active]!.code}` : undefined}
          aria-invalid={error !== undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          value={value.text}
          onInput={(event) => {
            onChange({ text: event.currentTarget.value });
            setActive(0);
            setIsOpen(true);
          }}
          onFocus={() => {
            setIsOpen(true);
            onFocus();
          }}
          onClick={() => setIsOpen(true)}
          onBlur={handleBlur}
          onKeyDown={handleKey}
        />
        <p class={hasNoMatch ? 'rp-hint' : 'rp-sr'} role="status">
          {hasMatches && t('form.suggestions', { count: String(matches.length) })}
          {hasNoMatch && t('form.noMatch')}
          {isWaiting && t('form.loading')}
        </p>
        {error && <p id={`${id}-error`} class="rp-error" role="alert">{error}</p>}
        <ul
          id={`${id}-list`}
          ref={list}
          class="rp-suggest"
          role="listbox"
          aria-label={label}
          hidden={!hasMatches}
          // A list that scrolls would be a tab stop of its own.
          tabIndex={-1}
          // Keeps the focus in the field, so that blur does not close the list before a click or scroll.
          onMouseDown={(event) => event.preventDefault()}
        >
          {matches.map((airport, i) => (
            <li
              key={airport.code}
              id={`${id}-${airport.code}`}
              role="option"
              aria-selected={i === active}
              onClick={() => choose(airport)}
            >
              <strong>{airport.label}</strong>
              <span>{`${airport.name}, ${airport.country}`}</span>
            </li>
          ))}
        </ul>
        {isWaiting && <p class="rp-suggest rp-hint" aria-hidden="true">{t('form.loading')}</p>}
      </div>
    </div>
  );
}
