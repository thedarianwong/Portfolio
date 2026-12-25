import { defineConfig } from '@playwright/test';

// Not 4173 (Vite's default), so e2e never reuses a preview someone left running.
const PORT = 4317;
const BASE_URL = `https://localhost:${PORT}`;

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'artifacts/playwright/test-results',
  reporter: [['list'], ['html', { outputFolder: 'artifacts/playwright/report', open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    // The preview uses a self-signed cert (see vite.config.ts).
    ignoreHTTPSErrors: true,
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'portrait', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort --bypass-lock`,
    // Builds with window.__hall into dist-e2e/, so a debug build never overwrites dist/.
    env: { VITE_HALL_DEBUG: '1', HALL_OUT_DIR: 'dist-e2e' },
    url: BASE_URL,
    ignoreHTTPSErrors: true,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
