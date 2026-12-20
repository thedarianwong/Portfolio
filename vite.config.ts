import basicSsl from '@vitejs/plugin-basic-ssl';
import { defineConfig } from 'vitest/config';

// Static output only. basicSsl serves dev and preview over HTTPS with a self-signed cert, so a
// phone on the same Wi-Fi gets a secure context (WebGPU needs one): `npm run preview -- --host`.
export default defineConfig({
  plugins: [basicSsl()],
  build: {
    outDir: 'dist',
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts', 'tests/{scene,paths,ui}/**/*.test.ts'],
    passWithNoTests: true,
  },
});
