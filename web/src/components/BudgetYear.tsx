import { MS_PER_DAY } from '../budget';

interface Props {
  locale: string;
  year: number;
  /** Days of the year the footprint uses up, at most a whole year is drawn. */
  days: number;
  label: string;
}

/** The year as twelve months, filled up to the day the footprint uses the budget until. */
export default function BudgetYear({ locale, year, days, label }: Props) {
  const format = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' });
  const months = Array.from({ length: 12 }, (_, month) => {
    const start = (Date.UTC(year, month, 1) - Date.UTC(year, 0, 1)) / MS_PER_DAY;
    const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return {
      name: format.format(Date.UTC(year, month, 1)),
      filled: Math.max(0, Math.min(1, (days - start) / length)),
    };
  });
  return (
    <div class="rp-year" role="img" aria-label={label}>
      {months.map(({ name, filled }) => (
        <div key={name}>
          <div class="rp-year-cell"><div style={{ width: `${filled * 100}%` }} /></div>
          <span>{name}</span>
        </div>
      ))}
    </div>
  );
}
