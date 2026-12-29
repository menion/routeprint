import type { ReferencePoints } from '../calculation';
import type { useTranslations } from '../i18n';

interface Row {
  id: string;
  name: string;
  /** Where the name leads. */
  href?: string;
  value: number;
  /** The value as shown. */
  text: string;
  color: 'trip' | 'budget' | 'world';
}

type Translate = ReturnType<typeof useTranslations>['t'];

/** The yearly footprints that others are compared with, without their text. */
export function referenceRows(
  t: Translate, { yearlyBudget, worldAverage }: ReferencePoints,
): Omit<Row, 'text'>[] {
  return [
    { id: 'budget', color: 'budget', name: t('context.budget', { year: String(yearlyBudget.year) }), value: yearlyBudget.value },
    { id: 'world', color: 'world', name: t('context.world', { year: String(worldAverage.year) }), value: worldAverage.value },
  ];
}

interface Props {
  rows: Row[];
  /** The value of a bar across the whole width, the highest one unless given. */
  full?: number;
}

/** Values as a list with bars. */
export default function Bars({ rows, full = Math.max(...rows.map(({ value }) => value)) }: Props) {
  return (
    <ul class="rp-bars">
      {rows.map(({ id, name, href, value, text, color }) => (
        <li key={id}>
          <span>{href ? <a href={href}>{name}</a> : name}</span>
          <b>{text}</b>
          <div class="rp-bar" aria-hidden="true"><div class={`rp-bars-${color}`} style={{ width: `${value / full * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
