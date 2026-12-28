interface Locale {
  /** The language in its own words. */
  name: string;
  /** A translation made with AI says so until a native speaker has read it. */
  isReviewed: boolean;
}

/** The languages of the site by their code in addresses; English is the reference. */
export const LOCALES: Record<string, Locale> = {
  en: { name: 'English', isReviewed: true },
  cs: { name: 'Čeština', isReviewed: false },
  de: { name: 'Deutsch', isReviewed: false },
  es: { name: 'Español', isReviewed: false },
  fr: { name: 'Français', isReviewed: false },
  'pt-br': { name: 'Português (Brasil)', isReviewed: false },
};

export const DEFAULT_LOCALE = 'en';
