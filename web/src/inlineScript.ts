import { createHash } from 'node:crypto';
import type { AstroGlobal } from 'astro';

/** The chosen theme, for the head of a page: before the first paint, so that nothing flashes. */
export const THEME_SCRIPT = `try {
  const theme = localStorage.getItem('theme');
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.dataset.theme = theme;
  }
} catch {}`;

/**
 * Lets the page run a script that is written into it: the security policy of the page needs its
 * hash. Only in the frontmatter of the file with the head of the page.
 */
export function allowScript(page: AstroGlobal, script: string): string {
  page.csp?.insertScriptHash(`sha256-${createHash('sha256').update(script).digest('base64')}`);
  return script;
}
