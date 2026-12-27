/** How long a download may take, in milliseconds. */
export const TIME_LIMIT = 20_000;

/** Loads one of the site's data files; a stalled download fails after 20 seconds. */
export async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(path, { signal: AbortSignal.timeout(TIME_LIMIT) });
  if (!response.ok) {
    throw new Error(`${path}: HTTP ${response.status}`);
  }
  return await response.json() as T;
}
