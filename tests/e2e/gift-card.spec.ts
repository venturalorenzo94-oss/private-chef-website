import type { Page } from '@playwright/test';
import { it as itDict } from '@/lib/i18n/dictionaries/it';
import { giftCardAmount } from '@/lib/gift-cards';
import { HONEYPOT_FIELD } from '@/lib/gift-card-antibot';
import { expect, test } from './fixtures';

const { giftCard } = itDict;
const { form, packages, payment } = giftCard;

const required = (label: string) => `${label} *`;

/**
 * Only the digits of a displayed amount ("520 €", "CHF 1’040"…), so as not to depend on the format.
 */
const digits = (text: string | null) => (text ?? '').replaceAll(/\D/g, '');

/** Chooses the dinner city from the suggestions (Photon simulated in `fixtures.ts`). */
async function chooseCity(page: Page, name: string) {
  await page.getByRole('combobox').fill(name);
  await page.getByRole('option', { name: new RegExp(`^${name}`) }).click();
}

async function fillOrder(page: Page) {
  await page.getByLabel(required(form.people), { exact: true }).fill('4');
  await page.getByLabel(required(form.buyerName), { exact: true }).fill('Luca Verdi');
  await page.getByLabel(required(form.buyerEmail), { exact: true }).fill('luca@example.com');
  await page.getByLabel(required(form.recipientName), { exact: true }).fill('Anna Neri');
  await chooseCity(page, 'Como');
}

test.describe('gift card', () => {
  test.beforeEach(async ({ page }) => {
    // Controllable clock: needed to get past the anti-bot minimum fill time.
    await page.clock.install();
    await page.goto('/it/gift-card');
  });

  test('the total follows package, people and currency', async ({ page }) => {
    const total = page.locator('[aria-live="polite"]').filter({ hasText: packages.total });
    await expect(total).toContainText(packages.totalEmpty);

    await page.getByLabel(required(form.people), { exact: true }).fill('4');
    await expect(total).toContainText('× 4');
    expect(digits(await total.textContent())).toContain(String(giftCardAmount('essential', 4, 'eur') / 100));

    await page.getByText(packages.items.signature.name, { exact: true }).click();
    await expect.poll(async () => digits(await total.textContent())).toContain(
      String(giftCardAmount('signature', 4, 'eur') / 100),
    );

    await page.getByText(form.currencyChf).click();
    await expect(total).toContainText('CHF');
  });

  test('without Stripe configured, card is disabled and payment is by bank transfer', async ({ page }) => {
    await expect(page.getByRole('radio', { name: new RegExp(payment.card) })).toBeDisabled();
    await expect(page.getByText(payment.cardSoon)).toBeVisible();
    await expect(page.getByRole('radio', { name: payment.transfer })).toBeChecked();
    await expect(page.getByRole('button', { name: payment.submitTransfer })).toBeVisible();
  });

  test('the city must be chosen from the suggestions', async ({ page }) => {
    await page.getByRole('combobox').fill('Città che non esiste');
    await page.getByRole('button', { name: payment.submitTransfer }).click();

    await expect(page.getByText(form.venueHint)).toBeVisible();
    await expect(page.getByRole('combobox')).toHaveAttribute('aria-invalid', 'true');
  });

  test('warns about the surcharge beyond 40 km and blocks cities outside the area', async ({ page }) => {
    await chooseCity(page, 'Milano');
    await expect(page.getByText(form.venueFarWarning)).toBeVisible();
    await expect(page.getByRole('button', { name: payment.submitTransfer })).toBeEnabled();

    await chooseCity(page, 'Roma');
    await expect(page.getByText(form.venueTooFar)).toBeVisible();
    await expect(page.getByRole('button', { name: payment.submitTransfer })).toBeDisabled();
  });

  test('without server configuration the order fails with a clear message', async ({ page }) => {
    await fillOrder(page);
    await page.clock.fastForward('00:05');
    await page.getByRole('button', { name: payment.submitTransfer }).click();

    // The server validated the order, but without GIFT_CARD_SECRET it does not record it.
    await expect(page.getByRole('status').filter({ hasText: giftCard.status.unavailable })).toBeVisible();
    // The form stays filled in: the buyer can try again without rewriting everything.
    await expect(page.getByLabel(required(form.buyerName), { exact: true })).toHaveValue('Luca Verdi');
  });

  test('an automated submission (trap field filled in) is rejected', async ({ page }) => {
    await fillOrder(page);
    await page.locator(`input[name="${HONEYPOT_FIELD}"]`).fill('https://spam.example', { force: true });
    await page.clock.fastForward('00:05');
    await page.getByRole('button', { name: payment.submitTransfer }).click();

    await expect(page.getByRole('status').filter({ hasText: giftCard.status.invalid })).toBeVisible();
  });
});
