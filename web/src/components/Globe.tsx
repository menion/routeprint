import type { RouteDrawing } from '../map/draw';
import { isCodeAbove, isInWindow, PLANE, planeOn } from '../map/parts';

interface Props {
  drawing: RouteDrawing;
  width: number;
  height: number;
  /** Codes of the airports, in the order of the points. */
  codes: string[];
  label: string;
}

/** A route on the globe, with an airplane on the longest flight. The styles move it. */
export default function Globe({ drawing, width, height, codes, label }: Props) {
  const { horizon, points, arcs } = drawing;
  const plane = planeOn(drawing);
  const viewBox = `0 0 ${width} ${height}`;
  return (
    <div class={`rp-globe${isInWindow(drawing, width) ? ' is-close' : ''}`}>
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
            <text x={x} {...(isCodeAbove(points, codes, i) ? { y: y - 16 } : { y: y + 16, 'dominant-baseline': 'hanging' })}>{codes[i]}</text>
          </g>
        ))}
        {plane.size > 0 && (
          <g class="rp-globe-plane" style={{ offsetPath: `path("${plane.arc}")` }}>
            <path d={PLANE} transform={`scale(${plane.size.toFixed(2)})`} />
          </g>
        )}
      </svg>
    </div>
  );
}
