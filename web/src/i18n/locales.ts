interface Locale {
  /** The language in its own words. */
  name: string;
  /** A translation made with AI says so until a native speaker has read it. */
  isReviewed: boolean;
  /** Language and country as social networks write them. */
  social: string;
}

/** The languages of the site by their code in addresses; English is the reference. */
export const LOCALES: Record<string, Locale> = {
  en: { name: 'English', isReviewed: true, social: 'en_US' },
  cs: { name: 'Čeština', isReviewed: true, social: 'cs_CZ' },
  de: { name: 'Deutsch', isReviewed: false, social: 'de_DE' },
  es: { name: 'Español', isReviewed: false, social: 'es_ES' },
  fr: { name: 'Français', isReviewed: false, social: 'fr_FR' },
  'pt-br': { name: 'Português (Brasil)', isReviewed: false, social: 'pt_BR' },
};

export const DEFAULT_LOCALE = 'en';
