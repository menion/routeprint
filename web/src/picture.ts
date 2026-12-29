import { withTimeLimit } from './fetchJson';
import { HEIGHT, WIDTH } from './map/draw';
import type { RouteDrawing } from './map/draw';
import { isCodeAbove, isInWindow, PLANE, planeOn } from './map/parts';
import { CLOUD, LOGO } from './shapes';

/** The texts of a picture, in the language of the page. */
export interface PictureTexts {
  route: string;
  mass: string;
  /** What the mass is for: "CO₂e per passenger, one way · Economy". */
  scope: string;
  /** The range, and the choice for high-altitude effects when it is not the recommended one. */
  range: string;
  headline: string;
}

/** Upright, as most pictures are seen on phones. */
export const PICTURE_WIDTH = 1080;
export const PICTURE_HEIGHT = 1350;
const MARGIN = 72;
export const FONT = '"Hanken Grotesk Variable", system-ui, sans-serif';

type Color = (token: string) => string;

/** Draws with the colors of the light theme from the styles, also when the page is dark. */
export function withLightColors(draw: (color: Color) => void): void {
  const probe = document.createElement('span');
  probe.style.colorScheme = 'light';
  // With a contrast theme of the system all colors would come out the same.
  probe.style.forcedColorAdjust = 'none';
  document.body.append(probe);
  const color: Color = (token) => {
    probe.style.color = `var(--rp-${token})`;
    return getComputedStyle(probe).color;
  };
  try {
    // Older browsers do not know light-dark() and would draw everything in one color.
    if (color('ink') === color('sky-1')) {
      throw new Error('No colors');
    }
    draw(color);
  } finally {
    probe.remove();
  }
}

/** Lines no wider than a limit; a single longer word stays whole. */
export function wrap(text: string, limit: number, widthOf: (line: string) => number): string[] {
  // Not \s, which is also the no-break space.
  return text.split(' ').reduce<string[]>((lines, word) => {
    const longer = lines.length > 0 ? `${lines.at(-1)} ${word}` : word;
    return lines.length > 0 && widthOf(longer) <= limit
      ? [...lines.slice(0, -1), longer]
      : [...lines, word];
  }, []);
}

/** The sky with two clouds, behind everything else. */
export function drawSky(
  context: CanvasRenderingContext2D, width: number, height: number, color: Color,
): void {
  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, color('sky-1'));
  sky.addColorStop(0.6, color('sky-2'));
  sky.addColorStop(1, color('sky-3'));
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);
  [[width - 210, 0.12 * height, 1.3], [-70, 0.8 * height, 1.7]].forEach(([x, y, scale]) => {
    context.save();
    context.translate(x!, y!);
    context.scale(scale!, scale!);
    context.fillStyle = color('cloud');
    context.globalAlpha = 0.85;
    context.fill(new Path2D(CLOUD));
    context.restore();
  });
}

/** The route as on the result page, in a box of the size of its drawing. */
export function drawGlobe(
  context: CanvasRenderingContext2D, drawing: RouteDrawing, codes: string[], color: Color,
): void {
  const { horizon, points, arcs } = drawing;
  const circle = (x: number, y: number, radius: number): Path2D => {
    const path = new Path2D();
    path.arc(x, y, radius, 0, 2 * Math.PI);
    return path;
  };
  const line = (path: string, stroke: string, width: number, opacity = 1): void => {
    context.globalAlpha = opacity;
    context.strokeStyle = stroke;
    context.lineWidth = width;
    context.stroke(new Path2D(path));
    context.globalAlpha = 1;
  };
  const hasWindow = isInWindow(drawing, WIDTH);
  const frame = new Path2D();
  if (hasWindow) {
    frame.roundRect(30, 6, WIDTH - 60, HEIGHT - 60, 150);
  }

  context.save();
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.save();
  if (hasWindow) {
    context.clip(frame);
    context.fillStyle = color('sky-2');
    context.fillRect(0, 0, WIDTH, HEIGHT);
  }
  context.fillStyle = color('air');
  context.globalAlpha = 0.22;
  [1.055, 1.022].forEach((size) => context.fill(circle(horizon.x, horizon.y, horizon.radius * size)));
  context.globalAlpha = 1;
  const { x, y, radius } = horizon;
  const sea = context.createRadialGradient(
    x - 0.2 * radius, y - 0.56 * radius, 0, x - 0.2 * radius, y - 0.56 * radius, 1.7 * radius,
  );
  sea.addColorStop(0, color('sea-1'));
  sea.addColorStop(1, color('sea-2'));
  context.fillStyle = sea;
  context.fill(circle(x, y, radius));
  context.fillStyle = color('land');
  context.fill(new Path2D(drawing.land));
  context.fillStyle = color('sea-1');
  context.fill(new Path2D(drawing.lakes));
  line(drawing.borders, color('sea-2'), 1, 0.4);
  context.setLineDash([3, 3]);
  line(drawing.disputed, color('sea-2'), 1, 0.4);
  context.setLineDash([]);
  line(drawing.route, color('sea-2'), 6, 0.5);
  context.restore();
  if (hasWindow) {
    context.strokeStyle = color('window');
    context.lineWidth = 13;
    context.stroke(frame);
  }

  arcs.forEach((arc) => {
    line(arc, '#ffffff', 11);
    line(arc, color('cat-3'), 3.6);
  });
  context.font = `800 24px ${FONT}`;
  context.textAlign = 'center';
  points.forEach((point, i) => {
    context.fillStyle = '#ffffff';
    context.strokeStyle = color('airport');
    context.lineWidth = 3;
    context.fill(circle(point.x, point.y, 7));
    context.stroke(circle(point.x, point.y, 7));
    const isAbove = isCodeAbove(points, codes, i);
    context.textBaseline = isAbove ? 'alphabetic' : 'top';
    const top = point.y + (isAbove ? -16 : 16);
    context.strokeStyle = color('halo');
    context.lineWidth = 6;
    context.strokeText(codes[i]!, point.x, top);
    context.fillStyle = color('ink');
    context.fillText(codes[i]!, point.x, top);
  });
  const { arc, size } = planeOn(drawing);
  if (size > 0) {
    const [x0, y0, cx, cy, x1, y1] = arc.match(/-?[\d.]+/g)!.map(Number) as [number, number, number, number, number, number];
    // The middle of the curve, where it is parallel to the line between its ends.
    context.translate((x0 + 2 * cx + x1) / 4, (y0 + 2 * cy + y1) / 4);
    context.rotate(Math.atan2(y1 - y0, x1 - x0));
    context.scale(size, size);
    context.fillStyle = color('plane');
    context.fill(new Path2D(PLANE));
    line(PLANE, color('halo'), 2.5);
  }
  context.restore();
}

/** The logo in the current colors, in a box of 26 x 26 at this scale. */
export function drawLogo(context: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  context.lineWidth = 2;
  context.lineCap = 'round';
  [[5, 19], [21, 7]].forEach(([x, y]) => {
    context.beginPath();
    context.arc(x!, y!, 3, 0, 2 * Math.PI);
    context.stroke();
  });
  context.setLineDash([2, 3]);
  context.stroke(new Path2D(LOGO));
  context.restore();
}

export function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('No picture')), 'image/png');
  });
}

/** A picture of a result to send or save. Everything happens in the browser. */
export async function drawPicture(
  texts: PictureTexts, drawing: RouteDrawing, codes: string[],
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = PICTURE_WIDTH;
  canvas.height = PICTURE_HEIGHT;
  const context = canvas.getContext('2d')!;
  // The page may not have used all parts of the font yet. Without it the next one is used.
  await withTimeLimit(document.fonts.load(`800 48px ${FONT}`, Object.values(texts).join('')), 3000)
    .catch(() => undefined);
  const limit = PICTURE_WIDTH - 2 * MARGIN;
  const write = (text: string, y: number, size: number, weight: number): void => {
    context.font = `${weight} ${size}px ${FONT}`;
    // Long names of cities get smaller letters.
    const fitting = Math.min(size, size * limit / context.measureText(text).width);
    context.font = `${weight} ${fitting}px ${FONT}`;
    context.fillText(text, MARGIN, y);
  };

  withLightColors((color) => {
    drawSky(context, PICTURE_WIDTH, PICTURE_HEIGHT, color);
    context.save();
    // A window needs all of its frame below the texts; a globe can leave the picture at the bottom.
    const scale = isInWindow(drawing, WIDTH) ? 1.3 : 1.45;
    context.translate((PICTURE_WIDTH - WIDTH * scale) / 2, isInWindow(drawing, WIDTH) ? 645 : 590);
    context.scale(scale, scale);
    drawGlobe(context, drawing, codes, color);
    context.restore();

    context.fillStyle = color('ink');
    context.strokeStyle = color('ink');
    drawLogo(context, MARGIN - 4, 52, 1.9);
    context.font = `800 38px ${FONT}`;
    context.fillText(new URL(import.meta.env.SITE).host, MARGIN + 62, 90);

    write(texts.route, 166, 44, 700);
    write(texts.mass, 338, 190, 800);
    write(texts.scope, 420, 32, 600);
    write(texts.range, 462, 32, 600);
    // Two lines, in smaller letters where the language needs them.
    const [size, lines] = [48, 42, 36].map((size): [number, string[]] => {
      context.font = `800 ${size}px ${FONT}`;
      return [size, wrap(texts.headline, limit, (line) => context.measureText(line).width)];
    }).find(([, { length }], i) => length <= 2 || i === 2)!;
    lines.forEach((line, i) => write(line, 534 + i * size * 1.12, size, 800));
  });
  return toPng(canvas);
}
