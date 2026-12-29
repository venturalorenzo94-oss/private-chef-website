import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@assets': fileURLToPath(new URL('./assets/images', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Prevents `npm test` from failing while there are no test files yet.
    passWithNoTests: true,
    // `npm run test:coverage`: how much server logic is executed by the unit and property-based
    // tests.
    coverage: {
      provider: 'v8',
      include: ['src/lib/**', 'src/app/api/**'],
      exclude: [
        // Only next/font configuration: no logic.
        'src/lib/fonts.ts',
        // Drafts in sessionStorage and the IP from Next's headers: they only run in the browser or
        // inside a request, and are covered by the end-to-end tests (tests/e2e).
        'src/lib/quote-draft.ts',
        'src/lib/gift-card-draft.ts',
        'src/lib/client-ip.ts',
      ],
      reporter: ['text-summary', 'html', 'json-summary'],
      // Thresholds just below the current values: CI fails if coverage drops.
      thresholds: { lines: 85, statements: 84, functions: 80, branches: 78 },
    },
  },
});
