import type { LatLon } from '@routeprint/engine';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { fetchJson, TIME_LIMIT } from '../fetchJson';
import { useTranslations } from '../i18n';
import type { Outlines, World } from '../map/draw';
import worldUrl from '../map/world.json?url';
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

interface MapData {
  code: typeof import('../map/draw');
  outlines: Outlines;
}

let loading: Promise<MapData> | undefined;

/**
 * Loads code and outlines once. The next call after a failed load tries again, but older browsers
 * remember that the code failed until the page is reloaded.
 */
function loadMap(): Promise<MapData> {
  loading ??= Promise.race([
    Promise.all([import('../map/draw'), fetchJson<World>(worldUrl)]),
    // import() has no time limit of its own.
    new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Loading the map took too long')), TIME_LIMIT);
    }),
  ])
    .then(([code, world]) => ({ code, outlines: code.prepare(world) }))
    .catch((error: unknown) => {
      loading = undefined;
      throw error;
    });
  return loading;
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
