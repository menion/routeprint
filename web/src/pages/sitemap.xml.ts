import type { APIRoute } from 'astro';
import { LOCALES } from '../i18n/locales';

const files = Object.keys(import.meta.glob('./\\[locale\\]/*.astro'));

/** Every page in every language; how the languages belong together is in the pages. */
export const GET: APIRoute = ({ site }) => {
  const names = files.map((file) => file.replace(/^.*\/(.*)\.astro$/, '$1'));
  const urls = Object.keys(LOCALES).flatMap((locale) => {
    return names.map((name) => new URL(name === 'index' ? locale : `${locale}/${name}`, site).href);
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `<url><loc>${url}</loc></url>`).join('\n')}
</urlset>
`);
};
