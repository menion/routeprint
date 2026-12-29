import preact from '@astrojs/preact';
import { defineConfig } from 'astro/config';
import { DEFAULT_LOCALE, LOCALES } from './src/i18n/locales.ts';

export default defineConfig({
  site: 'https://routeprint.org',
  integrations: [preact()],
  // As the hosting redirects them (firebase.json).
  trailingSlash: 'never',
  security: {
    // Astro adds the scripts and styles of each page; the scripts written into pages add themselves.
    csp: {
      directives: [
        "default-src 'self'",
        // The picture for sharing.
        "img-src 'self' blob:",
        // The build writes the smallest part of the font into the stylesheet.
        "font-src 'self' data:",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
      ],
      // The widths of bars.
      styleDirective: { resources: ["'self'", { resource: "'unsafe-inline'", kind: 'attribute' }] },
    },
  },
  i18n: {
    locales: Object.keys(LOCALES),
    defaultLocale: DEFAULT_LOCALE,
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
});
