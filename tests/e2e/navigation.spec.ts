import { en } from '@/lib/i18n/dictionaries/en';
import { it as itDict } from '@/lib/i18n/dictionaries/it';
import { expect, test } from './fixtures';

// The texts come from the site dictionaries: if a label changes, the tests stay valid.

test.describe('language and redirects', () => {
  test('the root leads to the browser language', async ({ request }) => {
    const english = await request.get('/', { headers: { 'accept-language': 'en-GB,en;q=0.9' }, maxRedirects: 0 });
    expect(english.status()).toBe(307);
    expect(english.headers()['location']).toMatch(/\/en$/);

    // Unsupported language: Italian, the default language.
    const other = await request.get('/', { headers: { 'accept-language': 'de-DE' }, maxRedirects: 0 });
    expect(other.headers()['location']).toMatch(/\/it$/);
  });

  test('the switcher leads to the same page in the other language', async ({ page }) => {
    await page.goto('/it/preventivo');
    await expect(page.locator('html')).toHaveAttribute('lang', 'it');

    await page.getByRole('link', { name: itDict.languageSwitcher.switchTo }).click();
    await expect(page).toHaveURL(/\/en\/quote$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    await page.getByRole('link', { name: en.languageSwitcher.switchTo }).click();
    await expect(page).toHaveURL(/\/it\/preventivo$/);
  });
});

test.describe('menu', () => {
  test('opens the main pages and closes with Esc', async ({ page }) => {
    await page.goto('/it');
    const menuButton = page.getByRole('button', { name: itDict.header.menu });
    const menu = page.getByRole('navigation', { name: itDict.header.navLabel });

    await menuButton.click();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    await expect(menu).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(menuButton).toBeFocused();

    await menuButton.click();
    await menu.getByRole('link', { name: itDict.nav.giftCard }).click();
    await expect(page).toHaveURL(/\/it\/gift-card$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(itDict.giftCard.title);
  });
});

test.describe('page not found', () => {
  for (const path of ['/it/pagina-inesistente', '/en/preventivo', '/fr']) {
    test(`${path} returns 404 with a link to the home page`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(404);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(itDict.notFound.title);

      await page.getByRole('link', { name: itDict.notFound.backHome }).click();
      await expect(page).toHaveURL(/\/it$/);
    });
  }
});
