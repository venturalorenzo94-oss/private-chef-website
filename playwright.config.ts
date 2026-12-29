import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests: a real browser opens the site built for production (`next build` + `next
 * start`), as the Next.js guide recommends, and uses it like a visitor would. Calls to external
 * services (Photon, WhatsApp) are intercepted in `tests/e2e/fixtures.ts`.
 */
const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  // A forgotten `test.only` must not let CI pass with a single test.
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    locale: 'it-IT',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    // In CI the build is a separate step; locally it is rebuilt, so the tests run on the current
    // code.
    command: isCI ? `npm run start -- --port ${PORT}` : `npm run build && npm run start -- --port ${PORT}`,
    url: `${baseURL}/it`,
    reuseExistingServer: !isCI,
    timeout: 180_000,
    // Always without keys, even if there is a local `.env.local`: Next does not override variables
    // that are already defined (even empty ones). This way the tests give the same result
    // everywhere, create no payments, send no emails, and check that the site degrades well without
    // services.
    env: {
      SITE_URL: baseURL,
      STRIPE_SECRET_KEY: '',
      STRIPE_WEBHOOK_SECRET: '',
      RESEND_API_KEY: '',
      GIFT_CARD_EMAIL_FROM: '',
      GIFT_CARD_SECRET: '',
      GIFT_CARD_ADMIN_PASSWORD: '',
      GIFT_CARD_IBAN: '',
      GIFT_CARD_IBAN_HOLDER: '',
      GIFT_CARD_TWINT: '',
    },
  },
});
