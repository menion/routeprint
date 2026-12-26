/** Rounds before the unit is chosen, so 995 kg becomes 1 t (docs/design.md D2). */
export function toTwoFigures(value: number): number {
  return Number(value.toPrecision(2));
}

/** A footprint for reading: "660 kg", "1.1 t". */
export function formatMass(kg: number, locale: string): string {
  const value = toTwoFigures(kg);
  const isTonnes = value >= 1000;
  return `${formatNumber(isTonnes ? value / 1000 : value, locale)} ${isTonnes ? 't' : 'kg'}`;
}

/** Both ends in the unit of the upper one: "0.42 – 1.1 t". */
export function formatMassRange(low: number, high: number, locale: string): string {
  const isTonnes = toTwoFigures(high) >= 1000;
  const ends = [low, high].map((kg) => formatNumber(toTwoFigures(kg) / (isTonnes ? 1000 : 1), locale));
  return `${ends.join(' – ')} ${isTonnes ? 't' : 'kg'}`;
}

/** A calculation value: whole numbers from 1,000, else four significant digits. */
export function formatNumber(value: number, locale: string): string {
  const digits = Math.abs(value) >= 1000
    ? { maximumFractionDigits: 0 }
    : { maximumSignificantDigits: 4 };
  return new Intl.NumberFormat(locale, digits).format(value);
}

export function formatPercent(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'percent', maximumSignificantDigits: 3 }).format(value);
}
