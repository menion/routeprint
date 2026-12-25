import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://routeprint.org',
  i18n: {
    locales: ['en'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
});
