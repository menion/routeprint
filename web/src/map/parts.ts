import type { Point, RouteDrawing } from './draw';

/** An airplane around the point 0, 0 that flies to the right. */
export const PLANE = 'M26 0C26-5 14-6 6-6L-6-26H-13L-7-6H-17L-22-13H-27L-24 0-27 13H-22L-17 6H-7L-13 26H-6L6 6C14 6 26 5 26 0Z';

/**
 * Whether the code of an airport goes above it. Below is the usual place, as the flight rises from
 * the airport, but it has to be away from another airport close to it.
 */
export function isCodeAbove(points: Point[], codes: string[], index: number): boolean {
  const { x, y } = points[index]!;
  const nearest = points
    .filter((_, i) => codes[i] !== codes[index])
    .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]!;
  const isClose = Math.hypot(nearest.x - x, nearest.y - y) < 60;
  return isClose ? y <= nearest.y : y < nearest.y - 40;
}

/** The longest flight, which gets the airplane, and the size of the airplane. */
export function planeOn({ points, arcs }: RouteDrawing): { arc: string; size: number } {
  const lengths = points.slice(1).map((to, i) => Math.hypot(to.x - points[i]!.x, to.y - points[i]!.y));
  const length = Math.max(...lengths);
  // Both airports stay visible: smaller on a very short flight, and none on the shortest ones.
  const size = Math.min(1, length / 130);
  return { arc: arcs[lengths.indexOf(length)]!, size: size > 0.3 ? size : 0 };
}

/** A globe that does not fit into the picture gets a window; only its lower part may be cut off. */
export function isInWindow({ horizon }: RouteDrawing, width: number): boolean {
  const { x, y, radius } = horizon;
  return radius > Math.min(x, width - x, y);
}
