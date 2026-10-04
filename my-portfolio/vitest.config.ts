import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// The "@/*" alias is declared here rather than via vite-tsconfig-paths: that
// package (v6) pulls vite@8 -> rolldown@1, which needs node:util.styleText
// (Node >= 20.12) and crashes on this project's Node 18. One hand-written
// alias is cheaper than a Node upgrade. Keep it in sync with tsconfig.json.
//
// Node environment on purpose. The hero's tests cover pure math -- seeded
// randomness, time/shot/scroll conversions, camera transforms, formation
// geometry. Canvas output is verified by Playwright screenshots instead of by
// mocking a 2D context, which would only ever test the mock.
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
