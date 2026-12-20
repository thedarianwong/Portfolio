import basicSsl from '@vitejs/plugin-basic-ssl';
import { defineConfig } from 'vitest/config';

// Static output only. basicSsl serves dev and preview over HTTPS with a self-signed cert, so a
// phone on the same Wi-Fi gets a secure context (WebGPU needs one): `npm run preview -- --host`.
// HALL_OUT_DIR lets e2e build into dist-e2e/; scripts/prerender.ts reads the same variable.
const outDir = process.env.HALL_OUT_DIR ?? 'dist';

export default defineConfig({
  plugins: [basicSsl()],
  // Multi-page static site: preview serves each prerendered route's own index.html, no SPA fallback.
  appType: 'mpa',
  build: {
    outDir,
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts', 'tests/{scene,paths,ui}/**/*.test.ts'],
    passWithNoTests: true,
  },
});
