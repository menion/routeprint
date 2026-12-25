import type { APIRoute } from 'astro';
import { parse } from 'yaml';

// The browser gets the same files that the tests check, as one JSON file per version.
const files = import.meta.glob<string>('../../../../../methodology/*/*.yaml', {
  query: '?raw', import: 'default', eager: true,
});

export function getStaticPaths() {
  const versions = new Set(Object.keys(files).map((path) => path.split('/').at(-2)!));
  return [...versions].map((version) => ({ params: { version } }));
}

export const GET: APIRoute = ({ params }) => {
  const read = (name: string): unknown => {
    return parse(files[`../../../../../methodology/${params['version']}/${name}.yaml`]!);
  };
  return Response.json({ flight: read('flight'), context: read('context') });
};
