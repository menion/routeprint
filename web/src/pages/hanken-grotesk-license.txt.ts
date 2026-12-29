import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

/** The license of the font has to come with it. Read when the site is built. */
export function GET(): Response {
  const path = createRequire(import.meta.url).resolve('@fontsource-variable/hanken-grotesk/LICENSE');
  return new Response(readFileSync(path, 'utf8'));
}
