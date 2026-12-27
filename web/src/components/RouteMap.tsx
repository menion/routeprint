import type { LatLon } from '@routeprint/engine';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { fetchJson, TIME_LIMIT } from '../fetchJson';
import { useTranslations } from '../i18n';
import type { Outlines, Point, World } from '../map/draw';
import worldUrl from '../map/world.json?url';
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

  /** Above or below the airport, away from the nearest other one, so that codes do not overlap. */
  function codePlace(points: Point[], index: number) {
    const { x, y } = points[index]!;
    const nearest = points
      .filter((_, i) => codes[i] !== codes[index])
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]!;
    return y <= nearest.y ? { y: y - 9 } : { y: y + 9, 'dominant-baseline': 'hanging' };
  }

  return (
    <section class="rp-card rp-map-card" aria-labelledby="map-title">
      <h2 id="map-title" class="rp-side-title">{t('map.title')}</h2>
      <div class="rp-map">
        {map && drawing && (
          <svg viewBox={`0 0 ${map.code.WIDTH} ${map.code.HEIGHT}`} role="img" aria-label={t('map.label', { route })}>
            <path class="rp-map-globe" d={drawing.globe} />
            <path class="rp-map-land" d={drawing.land} />
            <path class="rp-map-lake" d={drawing.lakes} />
            <path class="rp-map-border" d={drawing.borders} />
            <path class="rp-map-border is-disputed" d={drawing.disputed} />
            <path key={key} class="rp-map-route" d={drawing.route} pathLength="1" />
            {drawing.points.map(({ x, y }, i) => (
              <g key={i}>
                <circle cx={x} cy={y} r="4" />
                <text x={x} {...codePlace(drawing.points, i)}>{codes[i]}</text>
              </g>
            ))}
          </svg>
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
