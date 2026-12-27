import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

const FRAMEWORK_MSG = 'No UI frameworks: vanilla TypeScript only (CLAUDE.md, Stack).';
const THREE_MSG = 'The front door must not import Three.js.';
const frameworkNames = ['react', 'react-dom', 'vue', 'svelte'];
const frameworks = frameworkNames.map((name) => ({ name, message: FRAMEWORK_MSG }));
const frameworkPatterns = [{ group: frameworkNames.map((n) => `${n}/*`), message: FRAMEWORK_MSG }];

export default defineConfig(
  { ignores: ['dist/', 'dist-e2e/', 'dist-preview/', 'artifacts/', 'node_modules/', 'Archive/', '.claude/', 'test-results/', 'playwright-report/'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      'no-restricted-imports': ['error', { paths: frameworks, patterns: frameworkPatterns }],
    },
  },
  {
    // The front door is a 2D canvas module: Three.js loads in the background, never here.
    files: ['src/shot/frontdoor.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [...frameworks, { name: 'three', message: THREE_MSG }],
          patterns: [...frameworkPatterns, { group: ['three/*'], message: THREE_MSG }],
        },
      ],
    },
  },
);
