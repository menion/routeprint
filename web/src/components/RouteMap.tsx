import type { LatLon } from '@routeprint/engine';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { useTranslations } from '../i18n';
import { loadMap } from '../map/load';
import type { MapData } from '../map/load';
import Globe from './Globe';
import Help from './Help';
import SourceLinks from './SourceLinks';

interface Props {
  locale: string;
  /** Codes in travel order, the way there only. */
  codes: string[];
  airports: Record<string, LatLon>;
  /** The same as text, for screen readers. */
  route: string;
  caption: string;
  /** Source ids of the distance in the caption. */
  sources: string[];
}

/** The route on a map. Its code and outlines load after the result, which does not need them. */
export default function RouteMap({ locale, codes, airports, route, caption, sources }: Props) {
  const { t } = useTranslations(locale);
  const [map, setMap] = useState<MapData>();
  const [hasFailed, setHasFailed] = useState(false);

  const key = codes.join('-');
  useEffect(() => {
    if (!map) {
      setHasFailed(false);
      loadMap().then(setMap, () => setHasFailed(true));
    }
    // After a failed load, another trip is a chance to try again, in most browsers.
  }, [key]);

  const drawing = useMemo(() => {
    return map?.code.drawRoute(map.outlines, codes.map((code) => airports[code]!));
  }, [map, key, airports]);

  return (
    <section class="rp-map-part" aria-labelledby="map-title">
      <h2 id="map-title" class="rp-sr">{t('map.title')}</h2>
      <div class="rp-map">
        {map && drawing && (
          <Globe
            // Another route starts its flight from the beginning.
            key={key}
            drawing={drawing}
            width={map.code.WIDTH}
            height={map.code.HEIGHT}
            codes={codes}
            label={t('map.label', { route })}
          />
        )}
        <p class="rp-hint" role="status">{map ? '' : t(hasFailed ? 'map.failed' : 'map.loading')}</p>
      </div>
      <div class="rp-with-help">
        <p>{caption}</p>
        <Help id="help-map" label={t('help.map')}>
          <p>{t('help.mapDistance')}</p>
          <p>{t('help.mapBorders')}</p>
          <SourceLinks locale={locale} ids={[...sources, 'natural-earth']} />
        </Help>
      </div>
    </section>
  );
}
