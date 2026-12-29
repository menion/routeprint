import { fetchJson, withTimeLimit } from '../fetchJson';
import type { Outlines, World } from './draw';
import worldUrl from './world.json?url';

export interface MapData {
  code: typeof import('./draw');
  outlines: Outlines;
}

let loading: Promise<MapData> | undefined;

/**
 * Loads code and outlines once. The next call after a failed load tries again, but older browsers
 * remember that the code failed until the page is reloaded.
 */
export function loadMap(): Promise<MapData> {
  loading ??= withTimeLimit(Promise.all([import('./draw'), fetchJson<World>(worldUrl)]))
    .then(([code, world]) => ({ code, outlines: code.prepare(world) }))
    .catch((error: unknown) => {
      loading = undefined;
      throw error;
    });
  return loading;
}
