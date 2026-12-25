import en from './en.json';

export type MessageKey = keyof typeof en;

const catalogs: Record<string, Partial<Record<MessageKey, string>>> = { en };

/** The text for a locale, English where a translation is missing; {name} is filled from values. */
export function translate(
  locale: string, key: MessageKey, values: Record<string, string> = {},
): string {
  const text = catalogs[locale]?.[key] ?? en[key];
  return text.replace(/\{(\w+)\}/g, (match, name: string) => values[name] ?? match);
}

/** The locale of a page and its texts; pass Astro.currentLocale. */
export function useTranslations(currentLocale: string | undefined) {
  const locale = currentLocale ?? 'en';
  return {
    locale,
    t: (key: MessageKey, values?: Record<string, string>) => translate(locale, key, values),
  };
}
