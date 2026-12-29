import { readFileSync } from 'node:fs';
import { airportsFromCoords } from '@routeprint/engine';
import { geoArea, geoDistance } from 'd3-geo';
import { describe, expect, it } from 'vitest';
import { coversMap, decode, drawRoute, HEIGHT, prepare, WIDTH } from '../src/map/draw';
import type { World } from '../src/map/draw';
import { isInWindow } from '../src/map/parts';
import { DATA_VERSION } from '../src/versions';

function json<T>(path: string): T {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as T;
}

const world = json<World>('../src/map/world.json');
const outlines = prepare(world);
const airports = airportsFromCoords(json(`../public/data/${DATA_VERSION}/coords.json`));

function draw(route: string) {
  return drawRoute(outlines, route.split('-').map((code) => airports[code]!));
}

describe('map of a route', () => {
  it.each([
    ['a long flight', 'PRG-JFK'],
    ['a very short one', 'PRG-VIE'],
    ['one across the date line', 'HND-SFO'],
    ['one near the pole', 'TOS-LYR'],
    ['one on the southern half', 'SYD-SCL'],
    ['one along the equator', 'NBO-SIN'],
    ['the other side of the world', 'LHR-SYD'],
    ['more than half the globe', 'AKL-LAX-LHR'],
    ['a way that leads farther than its airports', 'DXB-JFK-PER'],
    ['nearly the whole globe', 'MEL-LAX-NBO'],
    ['a trip back to where it starts', 'PRG-FRA-PRG'],
  ])('shows all airports of %s, with land around them', (_, route) => {
    const { points, land, route: line } = draw(route);
    expect(points).toHaveLength(route.split('-').length);
    points.forEach(({ x, y }) => {
      // Room for the airport codes.
      expect(x).toBeGreaterThan(20);
      expect(x).toBeLessThan(WIDTH - 20);
      expect(y).toBeGreaterThan(20);
      expect(y).toBeLessThan(HEIGHT - 20);
    });
    expect(land).not.toBe('');
    // One line without a gap.
    expect(line).toMatch(/^M[^M]+$/);
    expect(land + line).not.toMatch(/NaN/);
  });

  it('has the edge of the globe in the picture on a long flight only', () => {
    ['PRG-JFK', 'LHR-JFK', 'CDG-YYZ', 'LHR-SYD', 'LIS-YYZ-BOG', 'LHR-LOS-DXB', 'LAX-JFK-UIO'].forEach((route) => {
      const { x, y, radius } = draw(route).horizon;
      expect(y - radius, route).toBeGreaterThan(0);
      expect(x - radius, route).toBeGreaterThan(0);
      expect(x + radius, route).toBeLessThan(WIDTH);
    });
    expect(draw('PRG-VIE').horizon.radius).toBeGreaterThan(WIDTH);
  });

  it.each([
    ['PRG-JFK', false],
    ['LHR-SYD', false],
    ['PRG-VIE', true],
    ['BOG-CGK-SYD', true],
  ])('puts %s in a window only when the globe does not fit', (route, isExpected) => {
    expect(isInWindow(draw(route), WIDTH)).toBe(isExpected);
  });

  it('raises every flight above its way on the ground', () => {
    const { arcs, points, route } = draw('PRG-JFK');
    const [, y0, , control, , y1] = arcs[0]!.match(/-?[\d.]+/g)!.map(Number);
    expect(y0).toBeCloseTo(points[0]!.y, 0);
    expect(y1).toBeCloseTo(points[1]!.y, 0);
    const heights = route.match(/-?[\d.]+/g)!.map(Number).filter((_, i) => i % 2 === 1);
    expect((y0! + 2 * control! + y1!) / 4).toBeLessThan(Math.min(...heights) - 20);
    expect(draw('PRG-FRA-JFK').arcs).toHaveLength(2);
  });

  it('has north at the top', () => {
    const [north, south] = draw('PRG-VIE').points;
    expect(north!.y).toBeLessThan(south!.y);
  });

  it.each([
    'PRG-ADD', 'LHR-BOM', 'LHR-PEK', 'AMS-HEL', 'SBY-PPT', 'TNR-BGI', 'CJU-MSY-SEA', 'KGD-ZSA-MRS',
    'PHC-MID-BRM', 'RMF-SZX',
  ])('is not all land or all lake on %s', (route) => {
    const { land, lakes } = draw(route);
    expect([land, lakes].some(coversMap)).toBe(false);
  });

  it('is all land on a short flight far from the sea', () => {
    expect(coversMap(draw('XBJ-KDH').land)).toBe(true);
  });

  it.each(['RAR', 'FUT'])('has an island under the airport %s', (code) => {
    const { lat, lon } = airports[code]!;
    const nearest = Math.min(...world.land.flatMap(([ring]) => {
      return decode(ring!, world.scale).map((point) => geoDistance(point, [lon, lat]));
    }));
    // About 25 km.
    expect(nearest).toBeLessThan(0.004);
  });

  it.each(['RAR-AIT', 'MLE-GAN'])('shows land between the small islands of %s', (route) => {
    expect(draw(route).land).not.toBe('');
  });

  it.each([
    ['Morocco and Western Sahara, at the coast', [-13.17, 27.67]],
    ['Abkhazia', [41.9, 42.75]],
    ['South Ossetia', [44.1, 42.1]],
    ['Transnistria', [29.31, 47.12]],
    ['Northern Cyprus', [33.4, 35.15]],
  ] as [string, [number, number]][])('draws the disputed border of %s apart from the others', (_, place) => {
    function distance(lines: number[][]): number {
      return Math.min(...lines.flatMap((steps) => {
        return decode(steps, world.scale).map((point) => geoDistance(point, place));
      }));
    }
    expect(distance(world.disputed)).toBeLessThan(0.02);
    expect(distance(world.disputed)).toBeLessThan(distance(world.borders));
  });

  it('has enough points on borders along a parallel, which is not the shortest way', () => {
    const longest = world.borders.map((steps) => {
      return Math.max(...steps.slice(2).filter((_, i) => i % 2 === 0).map(Math.abs)) / world.scale;
    });
    expect(Math.max(...longest)).toBeLessThan(2.5);
  });

  it('has outlines of land and lakes, not of what is around them', () => {
    [...world.land, ...world.lakes].forEach((rings) => {
      const coordinates = rings.map((ring) => decode(ring, world.scale));
      const area = geoArea({ type: 'Polygon', coordinates });
      expect(area).toBeGreaterThan(0);
      expect(area).toBeLessThan(2 * Math.PI);
    });
  });
});
