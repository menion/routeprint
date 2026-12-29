import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { catalogOf, translate } from '../src/i18n';
import type { MessageKey } from '../src/i18n';
import { DEFAULT_LOCALE, LOCALES } from '../src/i18n/locales';
import { LICENSES } from '../src/sources';

const content = new URL('../../content/', import.meta.url);
const read = (locale: string, file: string) => readFileSync(new URL(`${locale}/${file}`, content), 'utf8');
const files = (locale: string) => readdirSync(new URL(`${locale}/`, content)).sort();
const placeholders = (text: string) => (text.match(/\{[\w.]+\}/g) ?? []).sort();
const headings = (text: string) => text.match(/^#+ /gm);
const rows = (text: string) => text.match(/^(\||- |\d\. )/gm);
const anchors = (text: string) => text.match(/id="[\w-]+"/g);
const paragraphs = (text: string) => text.trim().split(/(?:\r?\n){2,}/).length;
const expectText = (text: string, name: string) => expect(text, name).toMatch(/\S/);
/** Addresses in a text, without the language of the pages. */
const links = (text: string, locale: string) => {
  return [...text.matchAll(/\]\(([^)]+)\)/g)].map(([, url]) => url!.replace(new RegExp(`^/${locale}/`), '/')).sort();
};

it('fills values into a text', () => {
  expect(translate('en', 'step.flight', { from: 'PRG', to: 'JFK' })).toBe('Flight PRG → JFK');
});

it('has texts for exactly the languages on the list', () => {
  expect(readdirSync(content).sort()).toEqual(Object.keys(LOCALES).sort());
});

it.each(Object.keys(LOCALES))('writes CO₂ with a subscript and keeps units on the line of their number: %s', (locale) => {
  const texts = files(locale).map((file) => [file, read(locale, file)] as const);
  [...Object.entries(catalogOf(locale)), ...texts].forEach(([name, text]) => {
    // Not \s, which is also the no-break space.
    expect(text, name).not.toMatch(/CO2|[\d}][ \r\n]+((km|kg|t|°C)(?!\p{L})|[Ll]it[erů])/u);
  });
});

it('has the part of About that the support links lead to', () => {
  expect(read(DEFAULT_LOCALE, 'about.md')).toContain('id="support"');
});

it('keeps French punctuation on the line of its word', () => {
  const texts = files('fr').map((file) => [file, read('fr', file)] as const);
  [...Object.entries(catalogOf('fr')), ...texts].forEach(([name, text]) => {
    expect(text, name).not.toMatch(/[ \r\n](?:[;?%»]|:(?!-)|!(?!\[))|«[ \r\n]/);
  });
});

describe.each(Object.keys(LOCALES).filter((id) => id !== DEFAULT_LOCALE))('texts in %s', (locale) => {
  const original = catalogOf(DEFAULT_LOCALE);
  const translated = catalogOf(locale);

  it('are complete, with the same placeholders', () => {
    expect(Object.keys(translated)).toEqual(Object.keys(original));
    (Object.keys(original) as MessageKey[]).forEach((key) => {
      expectText(translated[key], key);
      expect(placeholders(translated[key]), key).toEqual(placeholders(original[key]));
    });
  });

  it('have the same pages, with the same parts, values and links', () => {
    expect(files(locale)).toEqual(files(DEFAULT_LOCALE));
    files(locale).filter((file) => file.endsWith('.md')).forEach((file) => {
      const [text, english] = [read(locale, file), read(DEFAULT_LOCALE, file)];
      [placeholders, headings, anchors, rows, paragraphs].forEach((part) => expect(part(text), file).toEqual(part(english)));
      expect(links(text, locale), file).toEqual(links(english, DEFAULT_LOCALE));
      const [header, englishHeader] = [text, english].map((page) => {
        return parse(page.split('---')[1]!) as Record<string, string>;
      });
      expect(Object.keys(header!), file).toEqual(Object.keys(englishHeader!));
      Object.values(header!).forEach((part) => expectText(part, file));
    });
  });

  it('describe the same sources, in the same groups and with the same licenses', () => {
    const outline = (id: string) => {
      const { title, pageTitle, description, lead, groups } = parse(read(id, 'sources.yaml')) as {
        title: string;
        pageTitle: string;
        description: string;
        lead: string;
        groups: { title: string; id?: string; sources: Record<string, { use: string; license: string }> }[];
      };
      [title, pageTitle, description, lead, ...groups.map((group) => group.title)].forEach((text) => expectText(text, id));
      return groups.map(({ id: anchor, sources }) => ({
        anchor,
        sources: Object.entries(sources).map(([source, { use, license }]) => {
          [use, license].forEach((text) => expectText(text, source));
          return [source, Object.keys(LICENSES).filter((name) => license.includes(name))];
        }),
      }));
    };
    expect(outline(locale)).toEqual(outline(DEFAULT_LOCALE));
  });
});
