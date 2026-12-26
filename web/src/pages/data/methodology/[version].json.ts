import type { APIRoute } from 'astro';
import { readMethodology, versions } from '../../../methodology';

// The browser gets the same files that the tests check, as one JSON file per version.
export function getStaticPaths() {
  return versions.map((version) => ({ params: { version } }));
}

export const GET: APIRoute = ({ params }) => Response.json(readMethodology(params['version']!));
