import type { CalculationData } from '../calculation';
import { formatMass, formatNumber, toTwoFigures } from '../format';
import { useTranslations } from '../i18n';
import Bars, { referenceRows } from './Bars';
import Help from './Help';
import SourceLinks from './SourceLinks';

interface Props {
  locale: string;
  /** What the footprint is of, "This flight" or "This trip". */
  kind: string;
  /** Footprint per passenger. */
  kg: number;
  passengers: number;
  data: CalculationData;
}

/** The footprint next to yearly footprints of a person, and as a distance by car. */
export default function Comparisons({ locale, kind, kg, passengers, data }: Props) {
  const { t } = useTranslations(locale);
  const { yearlyBudget, worldAverage, averageCar } = data;
  const rows = [
    { id: 'trip', color: 'trip' as const, name: kind, value: kg },
    ...referenceRows(t, data),
  ];
  const distance = formatNumber(toTwoFigures(kg / averageCar.value), locale);

  return (
    <section class="rp-card" aria-labelledby="context-title">
      <div class="rp-with-help">
        <h2 id="context-title" class="rp-side-title">{t('context.title')}</h2>
        <Help id="help-context" label={t('help.context')}>
          <p>{t('help.contextBudget', { year: String(yearlyBudget.year) })}</p>
          <p>{t('help.contextWorld', { year: String(worldAverage.year) })}</p>
          <SourceLinks locale={locale} ids={[yearlyBudget.source, worldAverage.source]} />
        </Help>
      </div>
      <Bars rows={rows.map((row) => ({ ...row, text: formatMass(row.value, locale) }))} />
      {passengers > 1 && <p class="rp-hint">{t('context.perPassenger')}</p>}
      <div class="rp-with-help">
        <p>{t('context.car', { distance })}</p>
        <Help id="help-car" label={t('help.car')}>
          <p>{t('help.carText', { factor: formatNumber(averageCar.value, locale) })}</p>
          <SourceLinks locale={locale} ids={[averageCar.source]} />
        </Help>
      </div>
    </section>
  );
}
