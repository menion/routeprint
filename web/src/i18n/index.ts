import type en from './en.json';
import { DEFAULT_LOCALE, LOCALES } from './locales';

export type MessageKey = keyof typeof en;
type Catalog = Record<MessageKey, string>;

/** The page holds the texts of its language in an element with this id (Messages.astro). */
export const MESSAGES_ID = 'messages';

// Only while the site is built, so that a visitor does not download every language.
const catalogs: Record<string, Catalog> = import.meta.env.SSR
  ? import.meta.glob<Catalog>('./*.json', { eager: true, import: 'default' }) : {};
let pageCatalog: Catalog | undefined;

export function catalogOf(locale: string): Catalog {
  if (import.meta.env.SSR) {
    return catalogs[`./${locale}.json`]!;
  }
  pageCatalog ??= JSON.parse(document.getElementById(MESSAGES_ID)!.textContent!) as Catalog;
  return pageCatalog;
}

/** The text for a locale; {name} is filled from values. */
export function translate(
  locale: string, key: MessageKey, values: Record<string, string> = {},
): string {
  return catalogOf(locale)[key].replace(/\{(\w+)\}/g, (match, name: string) => values[name] ?? match);
}

/** The locale of a page and its texts; pass Astro.currentLocale. */
export function useTranslations(currentLocale: string | undefined) {
  const locale = currentLocale ?? DEFAULT_LOCALE;
  return {
    locale,
    t: (key: MessageKey, values?: Record<string, string>) => translate(locale, key, values),
  };
}

/** For getStaticPaths of the pages in pages/[locale]. */
export function localePaths() {
  return Object.keys(LOCALES).map((locale) => ({ params: { locale } }));
}
