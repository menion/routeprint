import type { MarkdownInstance } from 'astro';

interface Header {
  title: string;
  /** For search results, where the title says too little. */
  pageTitle?: string;
  lead: string;
}

const pages = import.meta.glob<MarkdownInstance<Header>>('../../content/*/*.md', { eager: true });
const sources = import.meta.glob<string>('../../content/*/sources.yaml', {
  query: '?raw', import: 'default', eager: true,
});

/** A text page from content/<locale>/. Only for the build. */
export function readPage(locale: string, name: string): MarkdownInstance<Header> {
  return pages[`../../content/${locale}/${name}.md`]!;
}

/** The texts of the Sources page as YAML. Only for the build. */
export function readSources(locale: string): string {
  return sources[`../../content/${locale}/sources.yaml`]!;
}
