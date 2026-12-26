"""Build the outlines of the route map from Natural Earth 1:50m (public domain).

Simplifies coastlines, large lakes and borders to what a map of a few hundred pixels can show.
Borders that Natural Earth marks as disputed, or as unrecognized in the ISO view, are kept apart,
so that the map can draw them differently and takes no side.
Input, from https://github.com/nvkelso/natural-earth-vector (geojson/, not stored here):
ne_50m_land.geojson, ne_50m_lakes.geojson, ne_50m_admin_0_boundary_lines_land.geojson
Run: python build_map.py land.geojson lakes.geojson borders.geojson web/src/map/world.json

Used for the current file: release v5.1.2, downloaded 2026-12-26, SHA-256
  land     e874b27a51d146452be360cafb3cc50c86001074a67d534113e6534682f9826b
  lakes    d350b75978b26fe839b797c2c529b2fb8f47fb3983c03f4964e36d5df9378a52
  borders  2faac4f6b34386f3d21b6e018cf151f241f00e5c936d44dd17d7d9bfb147fa48
"""

import json
import math
import sys
from pathlib import Path

# Units per degree in the output, about 1 km at the equator.
SCALE = 100
# Points closer than this to the simplified line are dropped, in degrees of latitude (about 4 km).
TOLERANCE = 0.04
# Longer lines keep a point in between, in degrees of longitude: the map draws the shortest way
# between two points, which is far from a border along a parallel, such as 49 N.
MAX_STEP = 2.0
# Smaller islands are dropped, in square degrees at the equator (about 40 km2).
MIN_AREA = 0.003
# The same for lakes (about 1,200 km2).
MIN_LAKE_AREA = 0.1

Point = tuple[float, float]


def simplify(line: list[Point]) -> list[Point]:
    """Douglas-Peucker, rounded; longitudes count by their length at the latitude of the line."""
    shrink = math.cos(math.radians(line[len(line) // 2][1]))
    keep = {0, len(line) - 1}
    stack = [(0, len(line) - 1)]
    while stack:
        first, last = stack.pop()
        (ax, ay), (bx, by) = line[first], line[last]
        dx, dy = (bx - ax) * shrink, by - ay
        length2 = dx * dx + dy * dy
        worst, index = TOLERANCE, None
        for i in range(first + 1, last):
            px, py = (line[i][0] - ax) * shrink, line[i][1] - ay
            t = min(1.0, max(0.0, (px * dx + py * dy) / length2)) if length2 else 0.0
            distance = math.hypot(px - t * dx, py - t * dy)
            if distance > worst:
                worst, index = distance, i
        if index is None and last - first > 1 and abs(bx - ax) > MAX_STEP:
            index = (first + last) // 2
        if index is not None:
            keep.add(index)
            stack += [(first, index), (index, last)]
    points = [(round(line[i][0] * SCALE) / SCALE, round(line[i][1] * SCALE) / SCALE)
              for i in sorted(keep)]
    return [p for i, p in enumerate(points) if i == 0 or p != points[i - 1]]


def area(ring: list[Point]) -> float:
    shrink = math.cos(math.radians(ring[0][1]))
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:]))) / 2 * shrink


def encode(line: list[Point]) -> list[int]:
    """The first point, then the steps from point to point: x, y, dx, dy, ..."""
    out: list[int] = []
    last = (0, 0)
    for x, y in line:
        point = (round(x * SCALE), round(y * SCALE))
        out += [point[0] - last[0], point[1] - last[1]]
        last = point
    return out


def parts(geometry: dict, single: str) -> list:
    return [geometry['coordinates']] if geometry['type'] == single else geometry['coordinates']


def main(land_path: str, lakes_path: str, borders_path: str, out: str) -> None:
    def features(path: str) -> list[dict]:
        return json.loads(Path(path).read_text(encoding='utf-8'))['features']

    def outlines(path: str, min_area: float) -> list[list[list[int]]]:
        # Measured after the simplification: an outline without an area can flood the whole map.
        return [
            [encode(ring) for ring in rings if area(ring) >= min_area]
            for feature in features(path)
            for polygon in parts(feature['geometry'], 'Polygon')
            for rings in [[simplify(ring) for ring in polygon]]
            if area(rings[0]) >= min_area
        ]

    land = outlines(land_path, MIN_AREA)
    lakes = outlines(lakes_path, MIN_LAKE_AREA)
    borders: list[list[int]] = []
    disputed: list[list[int]] = []
    for feature in features(borders_path):
        kind = feature['properties']
        is_recognized = (kind['FEATURECLA'] == 'International boundary (verify)'
                         and kind['FCLASS_ISO'] != 'Unrecognized')
        for line in parts(feature['geometry'], 'LineString'):
            simplified = simplify(line)
            if len(simplified) > 1:
                (borders if is_recognized else disputed).append(encode(simplified))
    counts = (f'{len(land)} islands, {len(lakes)} lakes, {len(borders)} borders, '
              f'{len(disputed)} disputed borders')
    if len(land) < 300 or len(lakes) < 50 or len(borders) < 300 or not disputed:
        raise SystemExit(f'{counts}: check the input')

    # One outline per line keeps the file readable in diffs.
    def rows(items: list) -> str:
        return '[\n' + ',\n'.join(json.dumps(i, separators=(',', ':')) for i in items) + '\n]'

    Path(out).write_text(
        f'{{\n"scale":{SCALE},\n"land":{rows(land)},\n"lakes":{rows(lakes)},\n'
        f'"borders":{rows(borders)},\n"disputed":{rows(disputed)}\n}}\n', encoding='utf-8', newline='\n')
    print(counts)


if __name__ == '__main__':
    main(*sys.argv[1:])
