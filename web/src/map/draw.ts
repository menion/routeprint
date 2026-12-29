import {
  geoAzimuthalEqualArea, geoCentroid, geoContains, geoDistance, geoInterpolate, geoOrthographic, geoPath,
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
  /** The edge of the globe, far outside the picture on a short flight. */
  horizon: Point & { radius: number };
  /** SVG paths. */
  land: string;
  lakes: string;
  borders: string;
  disputed: string;
  /** The shortest way on the ground. */
  route: string;
  /** Each flight, raised above the ground. */
  arcs: string[];
  /** Position of each airport. */
  points: Point[];
}

export const WIDTH = 640;
export const HEIGHT = 560;
/** Where the airports are: room for the sky above, for the arcs and for the airport codes. */
const ROUTE_AREA: [Position, Position] = [[175, 225], [WIDTH - 175, HEIGHT - 110]];
/** A short flight does not fill the map, or there would be nothing around it to recognize. */
const MIN_WIDTH_KM = 1000;
const EARTH_RADIUS_KM = 6371;
const DEGREES = 180 / Math.PI;
/** How far south of the route we look at the globe, so that the horizon is behind the route. */
const TILT = 18;
/** Close to the edge of a globe there is nothing to recognize. */
const MAX_GLOBE_ANGLE = 74;
/** A globe of this size fits into the picture with the air around it. */
const GLOBE_RADIUS = 303;
/** From this size on the horizon is out of the picture, or nearly so. */
const CLOSE_RADIUS = 500;
/** For routes that do not fit on one side of the globe; the rest is stretched and left out. */
const FLAT_ANGLE = 100;
/** The point opposite the center has no place on the map. */
const MAX_ANGLE = 179.9;

/** Height of the middle of a flight, as a part of the distance on the picture. */
const ARC_HEIGHT = 0.13;

type Position = [number, number];

const oneDigit = (value: number): number => Math.round(value * 10) / 10;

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

/**
 * Draws the shortest way between the airports, in travel order, on the globe, or on a flat map when
 * the route does not fit on one side of it. Fewer digits make shorter paths.
 */
export function drawRoute(outlines: Outlines, airports: LatLon[], digits = 1): RouteDrawing {
  const positions = airports.map(({ lat, lon }): Position => [lon, lat]);
  const route = { type: 'LineString' as const, coordinates: positions };
  const [lon, lat] = geoCentroid(route);
  const along = pointsAlong(positions);
  const farthestFrom = (point: Position): number => {
    return Math.max(...along.map((other) => geoDistance(point, other) * DEGREES));
  };
  const tilt = Math.max(0, Math.min(TILT, MAX_GLOBE_ANGLE - farthestFrom([lon, lat]), lat + 60));
  const center: Position = [lon, lat - tilt];
  const farthest = farthestFrom(center);
  const isGlobe = farthest <= MAX_GLOBE_ANGLE + 4;
  const clipAngle = isGlobe ? 90 : Math.min(MAX_ANGLE, Math.max(FLAT_ANGLE, farthest + 5));
  const projection = (isGlobe ? geoOrthographic() : geoAzimuthalEqualArea())
    .rotate([-center[0], -center[1]])
    .clipAngle(clipAngle)
    .fitExtent(ROUTE_AREA, route);
  const path = geoPath(projection).digits(digits);
  const maxScale = WIDTH * EARTH_RADIUS_KM / MIN_WIDTH_KM;
  const fitted = projection.scale();
  const wanted = isGlobe && fitted > GLOBE_RADIUS && fitted < CLOSE_RADIUS
    ? GLOBE_RADIUS
    : Math.min(fitted, maxScale);
  if (wanted !== fitted) {
    projection.scale(wanted).translate([0, 0]);
    const [[left, top], [right, bottom]] = path.bounds(route);
    const [[x0, y0], [x1, y1]] = ROUTE_AREA;
    projection.translate([(x0 + x1 - left - right) / 2, (y0 + y1 - top - bottom) / 2]);
  }
  if (isGlobe && wanted <= GLOBE_RADIUS) {
    // The whole globe is in the picture, so it is the globe that has to be in the middle.
    projection.translate([WIDTH / 2, projection.translate()[1]]);
  }
  const frame: [Position, Position] = [[-1, -1], [WIDTH + 1, HEIGHT + 1]];
  projection.clipExtent(frame);

  const [x0, y0] = projection(center)!;
  const farthestCorner = Math.max(...frame.flatMap(([x]) => frame.map(([, y]) => {
    return Math.hypot(x - x0, y - y0);
  })));
  const scale = projection.scale();
  // How far a point at an angle from the center is on each projection, and the other way round.
  const radius = isGlobe ? scale : 2 * scale * Math.sin(clipAngle / DEGREES / 2);
  const view = isGlobe
    ? Math.asin(Math.min(1, farthestCorner / scale))
    : 2 * Math.asin(Math.min(1, farthestCorner / (2 * scale)));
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
  const toPoint = (position: Position): Point => {
    const [x, y] = projection(position)!;
    return { x, y };
  };
  const points = positions.map(toPoint);
  const arcs = points.slice(1).map((to, i) => {
    const from = points[i]!;
    const middle = toPoint(geoInterpolate(positions[i]!, positions[i + 1]!)(0.5));
    const height = Math.hypot(to.x - from.x, to.y - from.y) * ARC_HEIGHT;
    // The curve passes halfway between its middle point and the line between its ends.
    const x = 2 * middle.x - (from.x + to.x) / 2;
    const y = 2 * (middle.y - height) - (from.y + to.y) / 2;
    return `M${[from.x, from.y].map(oneDigit)}Q${[x, y].map(oneDigit)} ${[to.x, to.y].map(oneDigit)}`;
  });
  return {
    horizon: { x: x0, y: y0, radius },
    land: areas(outlines.land),
    lakes: areas(outlines.lakes),
    borders: lines(outlines.borders),
    disputed: lines(outlines.disputed),
    // Smooth also on a large map.
    route: geoPath(projection.precision(0.1)).digits(2)(route) ?? '',
    arcs,
    points,
  };
}
