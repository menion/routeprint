import type { Methodology } from '@routeprint/engine';
import { parse } from 'yaml';
import type { ReferencePoints } from './calculation';

const files = import.meta.glob<string>('../../methodology/*/*.yaml', {
  query: '?raw', import: 'default', eager: true,
});

/** All versions in the repository. */
export const versions = [...new Set(Object.keys(files).map((path) => path.split('/').at(-2)!))];

/** The parameter files of a version. Only for the build: the browser loads them as JSON. */
export function readMethodology(version: string): { flight: Methodology; context: ReferencePoints } {
  const read = (name: string) => parse(files[`../../methodology/${version}/${name}.yaml`]!);
  return { flight: read('flight'), context: read('context') };
}
