import { existsSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import basicSsl from '@vitejs/plugin-basic-ssl';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

// Static output only. basicSsl serves dev and preview over HTTPS with a self-signed cert, so a
// phone on the same Wi-Fi gets a secure context (WebGPU needs one): `npm run preview -- --host`.
// HALL_OUT_DIR lets e2e build into dist-e2e/; scripts/prerender.ts reads the same variable.
const outDir = process.env.HALL_OUT_DIR ?? 'dist';

// Preview only: serve /work as /work/index.html, the way static hosts do, so prerendered deep links
// resolve without a trailing slash. Unknown paths still 404 (appType 'mpa').
function cleanUrls(dir: string): Plugin {
  return {
    name: 'hall-clean-urls',
    configurePreviewServer(server) {
      const root = resolve(dir);
      server.middlewares.use((req, _res, next) => {
        const [path = '/', query] = (req.url ?? '/').split('?');
        if (!path.endsWith('/') && extname(path) === '') {
          let decoded: string;
          try {
            decoded = decodeURIComponent(path);
          } catch {
            next();
            return;
          }
          const file = resolve(root, `.${decoded}`, 'index.html');
          if (file.startsWith(root + sep) && existsSync(file)) {
            req.url = `${path}/index.html${query === undefined ? '' : `?${query}`}`;
          }
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [basicSsl(), cleanUrls(outDir)],
  // Multi-page static site: preview serves each prerendered route's own index.html, no SPA fallback.
  appType: 'mpa',
  build: {
    outDir,
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts', 'tests/{scene,paths,ui}/**/*.test.ts'],
    passWithNoTests: true,
    // The long camera and sight-line sweeps take about 1 s alone and passed 5 s on a busy machine. Time only: no check changes.
    testTimeout: 20_000,
  },
});
