import { hotBath } from '../analogy';
import type { CalculationData } from '../calculation';
import {
  dailyDuration, formatExact, formatNumber, formatPercent, formatRounded,
} from '../format';
import { useTranslations } from '../i18n';
import Help from './Help';
import SourceLinks from './SourceLinks';

interface Props {
  locale: string;
  /** Footprint per passenger. */
  kg: number;
  passengers: number;
  data: CalculationData;
}

/** The button that explains the footprint with two things from everyday life. */
export default function Analogy({ locale, kg, passengers, data }: Props) {
  const { t } = useTranslations(locale);
  const { averageSuv, bathWater, boilerEfficiency, naturalGas } = data;
  const bath = hotBath(data);
  const baths = kg / bath.kg;

  return (
    <Help id="analogy" label={t('analogy.button')} isTextButton>
      <p class="rp-analogy">{t('analogy.suv', { distance: formatRounded(kg / averageSuv.value, locale) })}</p>
      <p>{t('analogy.suvText', { liters: formatExact(averageSuv.litersPer100Km, locale) })}</p>
      <p class="rp-analogy">{t('analogy.bath', { count: formatRounded(baths, locale) })}</p>
      <p>{t('analogy.bathText', { duration: dailyDuration(baths, locale) })}</p>
      {passengers > 1 && <p>{t('analogy.perPassenger')}</p>}
      <details class="rp-explain">
        <summary>{t('analogy.how')}</summary>
        <p>{t('analogy.suvHow', {
          kg: formatNumber(kg, locale), factor: formatNumber(averageSuv.value, locale),
        })}</p>
        <p>{t('analogy.bathHow', {
          liters: formatExact(bathWater.value, locale),
          warm: formatExact(bathWater.warmCelsius, locale),
          cold: formatExact(bathWater.coldCelsius, locale),
          heat: formatNumber(bath.kWh, locale),
          efficiency: formatPercent(boilerEfficiency.value, locale),
          gas: formatExact(naturalGas.value, locale),
          factor: formatNumber(bath.kg, locale),
          kg: formatNumber(kg, locale),
        })}</p>
        <p>{t('analogy.nonCo2')}</p>
        <SourceLinks
          locale={locale}
          ids={[averageSuv, bathWater, boilerEfficiency, naturalGas].map(({ source }) => source)}
        />
      </details>
    </Help>
  );
}
