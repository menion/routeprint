import { readFileSync } from 'node:fs';
import { airportsFromCoords } from '@routeprint/engine';
import { geoArea } from 'd3-geo';
import { describe, expect, it } from 'vitest';
import { coversMap, decode, drawRoute, HEIGHT, WIDTH } from '../src/map/draw';
import type { World } from '../src/map/draw';
import { DATA_VERSION } from '../src/versions';

function json<T>(path: string): T {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as T;
}

const world = json<World>('../src/map/world.json');
const airports = airportsFromCoords(json(`../public/data/${DATA_VERSION}/coords.json`));

function draw(route: string) {
  return drawRoute(world, route.split('-').map((code) => airports[code]!));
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
