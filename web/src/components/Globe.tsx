import type { Point, RouteDrawing } from '../map/draw';

interface Props {
  drawing: RouteDrawing;
  width: number;
  height: number;
  /** Codes of the airports, in the order of the points. */
  codes: string[];
  label: string;
}

const PLANE = 'M26 0C26-5 14-6 6-6L-6-26H-13L-7-6H-17L-22-13H-27L-24 0-27 13H-22L-17 6H-7L-13 26H-6L6 6C14 6 26 5 26 0Z';

/** Below the airport, as the flight rises from it, but away from another airport close to it. */
function codePlace(points: Point[], codes: string[], index: number) {
  const { x, y } = points[index]!;
  const nearest = points
    .filter((_, i) => codes[i] !== codes[index])
    .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]!;
  const isClose = Math.hypot(nearest.x - x, nearest.y - y) < 60;
  const isAbove = isClose ? y <= nearest.y : y < nearest.y - 40;
  return isAbove ? { y: y - 16 } : { y: y + 16, 'dominant-baseline': 'hanging' };
}

/** A route on the globe, with an airplane on the longest flight. The styles move it. */
export default function Globe({ drawing, width, height, codes, label }: Props) {
  const { horizon, points, arcs } = drawing;
  const lengths = points.slice(1).map((to, i) => Math.hypot(to.x - points[i]!.x, to.y - points[i]!.y));
  const length = Math.max(...lengths);
  const longest = arcs[lengths.indexOf(length)]!;
  // Both airports stay visible: smaller on a very short flight, and none on the shortest ones.
  const planeSize = Math.min(1, length / 130);
  // A globe larger than the picture gets a window.
  const isClose = horizon.radius > width / 2;
  const viewBox = `0 0 ${width} ${height}`;
  return (
    <div class={`rp-globe${isClose ? ' is-close' : ''}`}>
      <svg viewBox={viewBox} role="img" aria-label={label}>
        <defs>
          <radialGradient id="rp-sea" cx=".4" cy=".22" r=".85">
            <stop class="rp-sea-light" offset="0" />
            <stop class="rp-sea-dark" offset="1" />
          </radialGradient>
        </defs>
        {[1.055, 1.022].map((size) => (
          <circle key={size} class="rp-globe-air" cx={horizon.x} cy={horizon.y} r={horizon.radius * size} />
        ))}
        <circle class="rp-globe-sea" cx={horizon.x} cy={horizon.y} r={horizon.radius} />
        <path class="rp-globe-land" d={drawing.land} />
        <path class="rp-globe-lake" d={drawing.lakes} />
        <path class="rp-globe-border" d={drawing.borders} />
        <path class="rp-globe-border is-disputed" d={drawing.disputed} />
        <path class="rp-globe-ground" d={drawing.route} />
      </svg>
      {/* What moves is on its own, so that the land is not drawn again with it. */}
      <svg class="rp-globe-front" viewBox={viewBox} aria-hidden="true">
        {arcs.map((arc) => (
          <g key={arc}>
            <path class="rp-globe-trail" d={arc} pathLength="1" />
            <path class="rp-globe-flight" d={arc} pathLength="1" />
          </g>
        ))}
        {points.map(({ x, y }, i) => (
          <g key={i}>
            <circle class="rp-globe-airport" cx={x} cy={y} r="7" />
            <text x={x} {...codePlace(points, codes, i)}>{codes[i]}</text>
          </g>
        ))}
        {planeSize > 0.3 && (
          <g class="rp-globe-plane" style={{ offsetPath: `path("${longest}")` }}>
            <path d={PLANE} transform={`scale(${planeSize.toFixed(2)})`} />
          </g>
        )}
      </svg>
    </div>
  );
}
