import {
  geoAzimuthalEqualArea, geoCentroid, geoContains, geoDistance, geoInterpolate, geoLength, geoPath,
} from 'd3-geo';
import type { LatLon } from '@routeprint/engine';

/** Outlines from data-pipeline/map: first point, then steps, in units of 1/scale degree. */
export interface World {
  scale: number;
  land: number[][][];
  lakes: number[][][];
  borders: number[][];
  disputed: number[][];
}

interface Outline {
  /** Rings of an area, or one line. */
  coordinates: Position[][];
  /** Every point is within this angle of the center, in radians. */
  center: Position;
  radius: number;
}

/** The world decoded and measured once, for all routes. */
export type Outlines = Record<'land' | 'lakes' | 'borders' | 'disputed', Outline[]>;

export interface Point {
  x: number;
  y: number;
}

export interface RouteDrawing {
  /** SVG paths; the globe's edge is in view only on the longest routes. */
  globe: string;
  land: string;
  lakes: string;
  borders: string;
  disputed: string;
  route: string;
  /** Position of each airport. */
  points: Point[];
}

export const WIDTH = 380;
export const HEIGHT = 240;
/** Room for the airport codes around the route. */
const PADDING = 40;
/** A short flight does not fill the map, or there would be nothing around it to recognize. */
const MIN_WIDTH_KM = 1200;
const EARTH_RADIUS_KM = 6371;
const DEGREES = 180 / Math.PI;
/** The far side of the globe is stretched beyond recognition, so it is left out. */
const GLOBE_ANGLE = 100;
/** The point opposite the center has no place on the map. */
const MAX_ANGLE = 179.9;

type Position = [number, number];

export function decode(steps: number[], scale: number): Position[] {
  const line: Position[] = [];
  let [x, y] = [0, 0];
  for (let i = 0; i < steps.length; i += 2) {
    x += steps[i]!;
    y += steps[i + 1]!;
    line.push([x / scale, y / scale]);
  }
  return line;
}

function measure(coordinates: Position[][]): Outline {
  const points = coordinates.flat();
  const center = geoCentroid({ type: 'MultiPoint', coordinates: points });
  const radius = Math.max(...points.map((point) => geoDistance(center, point)));
  // Beyond a quarter of the globe a side can leave the circle around its two ends.
  return { coordinates, center, radius: radius < Math.PI / 2 ? radius : Math.PI };
}

export function prepare({ scale, land, lakes, borders, disputed }: World): Outlines {
  const area = (rings: number[][]) => measure(rings.map((ring) => decode(ring, scale)));
  const line = (steps: number[]) => measure([decode(steps, scale)]);
  return {
    land: land.map(area),
    lakes: lakes.map(area),
    borders: borders.map(line),
    disputed: disputed.map(line),
  };
}

const FRAME = new RegExp(`M(?:(?:-1|${WIDTH + 1}|${HEIGHT + 1})[,LZ])+(?=M|$)`);

/** Whether one of the outlines of an SVG path is the frame of the map itself. */
export function coversMap(path: string): boolean {
  return FRAME.test(path);
}

/** Points on the shortest way: a flight can pass farther from the center than its airports are. */
function pointsAlong(positions: Position[]): Position[] {
  return positions.slice(1).flatMap((to, i) => {
    const along = geoInterpolate(positions[i]!, to);
    return Array.from({ length: 33 }, (_, step) => along(step / 32));
  });
}

/** Draws the shortest way between the airports, in travel order, on a map centered on it. */
export function drawRoute(outlines: Outlines, airports: LatLon[]): RouteDrawing {
  const positions = airports.map(({ lat, lon }): Position => [lon, lat]);
  const route = { type: 'LineString' as const, coordinates: positions };
  const [lon, lat] = geoCentroid(route);
  // On a map centered on the route itself the shortest way is a straight line. Toward the equator
  // it bends as people know it from other maps.
  const shift = Math.min(Math.abs(lat), geoLength(route) * DEGREES / 6);
  const center: Position = [lon, lat - Math.sign(lat) * shift];
  const farthest = Math.max(...pointsAlong(positions).map((point) => {
    return geoDistance(center, point) * DEGREES;
  }));
  const clipAngle = Math.min(MAX_ANGLE, Math.max(GLOBE_ANGLE, farthest + 5));
  const projection = geoAzimuthalEqualArea()
    .rotate([-center[0], -center[1]])
    .clipAngle(clipAngle)
    .fitExtent([[PADDING, PADDING], [WIDTH - PADDING, HEIGHT - PADDING]], route);
  const path = geoPath(projection).digits(1);
  const maxScale = WIDTH * EARTH_RADIUS_KM / MIN_WIDTH_KM;
  if (projection.scale() > maxScale) {
    projection.scale(maxScale).translate([0, 0]);
    const [[left, top], [right, bottom]] = path.bounds(route);
    projection.translate([(WIDTH - left - right) / 2, (HEIGHT - top - bottom) / 2]);
  }
  const frame: [Position, Position] = [[-1, -1], [WIDTH + 1, HEIGHT + 1]];
  projection.clipExtent(frame);

  // On this projection, a point at an angle from the center is 2 × scale × sin(angle / 2) away.
  const [x0, y0] = projection(center)!;
  const farthestCorner = Math.max(...frame.flatMap(([x]) => frame.map(([, y]) => {
    return Math.hypot(x - x0, y - y0);
  })));
  const view = 2 * Math.asin(Math.min(1, farthestCorner / (2 * projection.scale())));
  const inView = (list: Outline[]): Outline[] => list.filter((outline) => {
    return geoDistance(center, outline.center) <= view + outline.radius;
  });

  const middle = projection.invert!([WIDTH / 2, HEIGHT / 2])!;
  const areas = (list: Outline[]): string => inView(list).map(({ coordinates }) => {
    const area = { type: 'Polygon' as const, coordinates };
    const drawn = path(area) ?? '';
    if (!coversMap(drawn) || geoContains(area, middle)) {
      return drawn;
    }
    // An outline that just touches the edge of the map or the globe can come out as everything
    // around it, so it is drawn again without the edge of the map and with another one of the globe.
    projection.clipExtent(null).clipAngle(clipAngle - 1);
    const redrawn = path(area) ?? '';
    projection.clipExtent(frame).clipAngle(clipAngle);
    return redrawn;
  }).join('');
  const lines = (list: Outline[]): string => path({
    type: 'MultiLineString', coordinates: inView(list).flatMap(({ coordinates }) => coordinates),
  }) ?? '';
  return {
    globe: path({ type: 'Sphere' }) ?? '',
    land: areas(outlines.land),
    lakes: areas(outlines.lakes),
    borders: lines(outlines.borders),
    disputed: lines(outlines.disputed),
    // Smooth also on a large map.
    route: geoPath(projection.precision(0.1)).digits(2)(route) ?? '',
    points: positions.map((position) => {
      const [x, y] = projection(position)!;
      return { x, y };
    }),
  };
}
