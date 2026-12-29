import { download } from './download';
import { loadMap } from './map/load';
import { drawGlobe, drawLogo, drawSky, FONT, toPng, withLightColors } from './picture';

/**
 * Makes public/preview.png, the picture of the site for links. The site does not use it: run it in
 * the console on a page of the development server, with
 * `(await import('/src/previewPicture.ts')).savePreview()`.
 */
export async function savePreview(): Promise<void> {
  const { code, outlines } = await loadMap();
  const route = code.drawRoute(outlines, [{ lat: 50.1, lon: 14.26 }, { lat: 40.64, lon: -73.78 }]);
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const context = canvas.getContext('2d')!;
  await document.fonts.load(`800 92px ${FONT}`);
  withLightColors((color) => {
    drawSky(context, canvas.width, canvas.height, color);
    context.save();
    context.translate(520, -20);
    context.scale(1.22, 1.22);
    drawGlobe(context, route, ['PRG', 'JFK'], color);
    context.restore();
    context.fillStyle = color('ink');
    context.strokeStyle = color('ink');
    drawLogo(context, 58, 190, 4.2);
    context.font = `800 92px ${FONT}`;
    context.fillText('Routeprint', 64, 390);
    context.font = `600 38px ${FONT}`;
    context.fillText(new URL(import.meta.env.SITE).host, 68, 446);
  });
  download(await toPng(canvas), 'preview.png');
}
