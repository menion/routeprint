import bibliography from '../../sources/bibliography.json';

export function findSource(id: string) {
  return bibliography.find((entry) => entry.id === id)!;
}

/** Link to a source on the Sources page. */
export function sourceUrl(locale: string, id: string): string {
  return `/${locale}/sources#${id}`;
}
