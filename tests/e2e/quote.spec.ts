import { en } from '@/lib/i18n/dictionaries/en';
import { it as itDict } from '@/lib/i18n/dictionaries/it';
import { expect, test } from './fixtures';

const { quote, footer } = itDict;

/** Form field by exact label (required ones end with " *"). */
const required = (label: string) => `${label} *`;

test.describe('quote', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/it/preventivo');
  });

  test('an empty form is not submitted and shows the fields to complete', async ({ page }) => {
    await page.getByRole('button', { name: quote.submit }).click();

    await expect(page.getByRole('status').filter({ hasText: quote.status.invalid })).toBeVisible();
    // The first invalid field receives the focus and is marked for screen readers.
    const date = page.getByLabel(required(quote.event.date), { exact: true });
    await expect(date).toBeFocused();
    await expect(date).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel(required(quote.client.email), { exact: true })).toHaveAttribute('aria-invalid', 'true');
  });

  test('a complete request opens WhatsApp with the message already written', async ({ page }) => {
    // A private dinner needs the address and the menu option, not the budget.
    await page.getByRole('group', { name: quote.event.typeLabel }).getByText(quote.event.types[0], { exact: true }).click();
    await page.getByLabel(required(quote.client.firstName), { exact: true }).fill('Giulia');
    await page.getByLabel(required(quote.client.lastName), { exact: true }).fill('Bianchi');
    await page.getByLabel(required(quote.client.email), { exact: true }).fill('giulia@example.com');
    await page.getByLabel(required(quote.client.phone), { exact: true }).fill('+41 79 123 45 67');
    await page.getByLabel(required(quote.event.date), { exact: true }).fill('2027-06-12');
    await page.getByLabel(required(quote.event.guests), { exact: true }).fill('6');

    // Address with suggestions (simulated Photon): the distance from the base ends up in the
    // message.
    await page.getByRole('combobox').fill('Como');
    // The first option keeps the written text as it is: the suggestion with coordinates is chosen.
    await page.getByRole('option', { name: /Como.*Lombardia/ }).click();
    await expect(page.getByRole('combobox')).toHaveValue(/Como.*Lombardia/);

    // Menu options are clickable cards: the real radio is hidden, so its label is clicked.
    await page.locator('label').filter({ has: page.locator('input[name="formula"]') }).first().click();
    await page.locator('input[name="privacy"]').check();

    const popupPromise = page.waitForEvent('popup');
    await page.getByRole('button', { name: quote.submit }).click();
    const popup = await popupPromise;

    const url = new URL(popup.url());
    expect(url.origin + url.pathname).toBe(`https://wa.me/${footer.phone.replaceAll(/\D/g, '')}`);
    const message = url.searchParams.get('text') ?? '';
    expect(message).toContain('Sono Giulia Bianchi');
    expect(message).toContain('una cena privata');
    expect(message).toContain('per circa 6 persone');
    expect(message).toMatch(/circa \d+([.,]\d)? km dalla sede/);
    expect(message).toContain('giulia@example.com');

    await expect(page.getByRole('status').filter({ hasText: quote.status.sent })).toBeVisible();
  });

  test('changing language keeps the completed fields', async ({ page }) => {
    await page.getByLabel(required(quote.client.firstName), { exact: true }).fill('Giulia');
    await page.getByLabel(required(quote.event.guests), { exact: true }).fill('12');
    await page.getByRole('link', { name: itDict.languageSwitcher.switchTo }).click();

    await expect(page).toHaveURL(/\/en\/quote$/);
    await expect(page.getByLabel(required(en.quote.client.firstName), { exact: true })).toHaveValue('Giulia');
    await expect(page.getByLabel(required(en.quote.event.guests), { exact: true })).toHaveValue('12');
  });

  test('reloading the page starts with an empty form', async ({ page }) => {
    await page.getByLabel(required(quote.client.firstName), { exact: true }).fill('Giulia');
    await page.reload();

    await expect(page.getByLabel(required(quote.client.firstName), { exact: true })).toHaveValue('');
  });
});
