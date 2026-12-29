import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { locales } from '@/lib/i18n/config';
import { pagePath, pages } from '@/lib/i18n/paths';
import { expect, test } from './fixtures';

/**
 * Automatic accessibility check with axe-core on every page, in both languages: WCAG 2.1 level A
 * and AA rules (contrast, labels, link names, structure, language…). axe finds about a third of the
 * problems: keyboard and screen readers must also be tested by hand.
 */
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

// Without animations: elements that fade in would be measured halfway.
test.use({ reducedMotion: 'reduce' });

/** Violations in readable form: rule, impact, elements involved. */
async function violations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return results.violations.map((v) => ({
    rule: v.id,
    impact: v.impact,
    help: v.help,
    targets: v.nodes.map((node) => node.target.join(' ')),
  }));
}

const paths = [...locales.flatMap((lang) => pages.map((page) => pagePath(lang, page))), '/it/pagina-inesistente'];

for (const path of paths) {
  test(`${path} has no WCAG 2.1 AA violations`, async ({ page }) => {
    await page.goto(path);
    expect(await violations(page)).toEqual([]);
  });
}
