/** Rounds before the unit is chosen, so 995 kg becomes 1 t (docs/design.md D2). */
export function toTwoFigures(value: number): number {
  return Number(value.toPrecision(2));
}

// The first of a month, which Intl writes as a plain 1.
const FIRST_DAY: Record<string, string> = { fr: '1er ', 'pt-br': '1º ' };

/** Like Intl.DateTimeFormat, but with "1er janvier" in French and "1º de janeiro" in Portuguese. */
export function dateFormatter(
  locale: string, options: Intl.DateTimeFormatOptions,
): (date: Date) => string {
  const format = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
  return (date) => {
    const text = format.format(date);
    return text.replace(/^1 /, FIRST_DAY[locale] ?? '1 ');
  };
}

/** A footprint for reading: "660 kg", "1.1 t"; the unit stays on the line of its number. */
export function formatMass(kg: number, locale: string): string {
  const value = toTwoFigures(kg);
  const isTonnes = value >= 1000;
  return `${formatNumber(isTonnes ? value / 1000 : value, locale)}\u00a0${isTonnes ? 't' : 'kg'}`;
}

/** Both ends in the unit of the upper one: "0.42–1.1 t". */
export function formatMassRange(low: number, high: number, locale: string): string {
  const isTonnes = toTwoFigures(high) >= 1000;
  const [from, to] = [low, high].map((kg) => toTwoFigures(kg) / (isTonnes ? 1000 : 1));
  const format = new Intl.NumberFormat(locale);
  // Firefox before 116 has no formatRange.
  const range = format.formatRange?.(from!, to!) ?? `${format.format(from!)}–${format.format(to!)}`;
  return `${range}\u00a0${isTonnes ? 't' : 'kg'}`;
}

/** A calculation value: whole numbers from 1,000, else four significant digits. */
export function formatNumber(value: number, locale: string): string {
  const digits = Math.abs(value) >= 1000
    ? { maximumFractionDigits: 0 }
    : { maximumSignificantDigits: 4 };
  return new Intl.NumberFormat(locale, digits).format(value);
}

/** A change for reading: whole percent, from 100% in two significant figures: "+300%", "−15%". */
export function formatChange(value: number, locale: string): string {
  const format = new Intl.NumberFormat(locale, {
    style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero',
  });
  return format.format(Math.abs(value) < 1 ? value : toTwoFigures(value)).replace('-', '−');
}

/** A value for reading, in two significant figures: "5,000", "0.69". */
export function formatRounded(value: number, locale: string): string {
  return formatNumber(toTwoFigures(value), locale);
}

/** A value as cited, not rounded like results. */
export function formatExact(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(value);
}

export function formatPercent(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'percent', maximumSignificantDigits: 3 }).format(value);
}

/** How long something done once a day takes: "76 days", "8 months", "4.9 years". */
export function dailyDuration(times: number, locale: string): string {
  const years = times / 365;
  let [value, unit] = [toTwoFigures(years), 'year'];
  if (times < 90) {
    [value, unit] = [toTwoFigures(times), 'day'];
  } else if (years < 1) {
    [value, unit] = [Math.round(years * 12), 'month'];
  }
  return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' })
    .format(value).replace(/ /g, '\u00a0');
}
