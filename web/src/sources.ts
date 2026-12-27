import bibliography from '../../sources/bibliography.json';

/** Links by the name of a license, as written in content/<locale>/sources.yaml. */
export const LICENSES: Record<string, string> = {
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
  'CC0 1.0': 'https://creativecommons.org/publicdomain/zero/1.0/',
  'Apache License 2.0': 'https://www.apache.org/licenses/LICENSE-2.0',
  'Open Government Licence v3.0': 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
};

export function findSource(id: string) {
  return bibliography.find((entry) => entry.id === id)!;
}

/** Link to a source on the Sources page. */
export function sourceUrl(locale: string, id: string): string {
  return `/${locale}/sources#${id}`;
}
