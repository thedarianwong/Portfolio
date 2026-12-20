# M1-1: Scaffold

**Owner:** lead   **Branch:** feature/m1-1-scaffold (cut from feat/portfolio, PR into feat/portfolio)   **Status:** draft

## Goal
Stand up an empty, buildable Vite + strict TypeScript repo with the PRD folder skeleton, Vitest,
Playwright, lint and CI, so every later task runs the same six commands.
PRD: Tech stack and architecture (Stack, Folders and owners, Testing). BUILD_PLAN: M1 Scaffold, M1-1.

## Covers
- FRs: none directly. Enables FR-18 (static output) and the PRD Testing section.
- NFRs: Hosting (static output, no server code), Cost ($0), Privacy (no third-party runtime scripts).
- Budgets: sets the JS baseline. test-runner records the gzipped JS of the empty shell (budget 200 KB).

## Files (all lead-owned unless noted)
- `package.json`, `package-lock.json`: scripts named exactly `typecheck`, `lint`, `test`, `e2e`,
  `build`, `preview` (no others). Dependencies `three` and `gsap` pinned exact (current release at
  scaffold, no `^` or `~`). devDependencies: vite, typescript, vitest, @playwright/test, eslint,
  typescript-eslint, @vitejs/plugin-basic-ssl (all pinned exact). `engines.node` `>=22`.
- `.nvmrc`: `22`.
- `tsconfig.json`: `strict: true`, `noUncheckedIndexedAccess: true`, `moduleResolution: bundler`,
  `noEmit`; includes src, tests, scripts.
- `vite.config.ts`: static build to `dist/`; `@vitejs/plugin-basic-ssl` so `npm run preview -- --host`
  serves HTTPS on the LAN (self-signed cert; the phone taps through one warning). Vitest block: include `src/**/*.test.ts`,
  `scripts/**/*.test.ts`, `tests/{scene,paths,ui}/**/*.test.ts`; `passWithNoTests: true`.
- `playwright.config.ts`: testDir `tests/e2e`; projects `desktop` 1280x800 and `portrait` 390x844;
  webServer runs build then preview on a fixed port (HTTPS, so `ignoreHTTPSErrors: true`); outputDir under `artifacts/`. The `e2e` script
  passes when there are no tests (`--pass-with-no-tests`).
- `eslint.config.js`: flat config with typescript-eslint recommended; `no-restricted-imports` bans
  `three` and `three/*` in `src/shot/frontdoor.ts`, and bans react, react-dom, vue and svelte everywhere.
- `.github/workflows/ci.yml`: on pull_request and push to feat/portfolio; Node 22; `npm ci`,
  typecheck, lint, test, build. No secrets, no deploy step.
- `index.html`: `lang="en"`, viewport meta, title `Hall of Fame`, `<main id="simple">` holding an
  `h1` "Hall of Fame" (the slot M1-3's prerender fills), module script `/src/main.ts`.
- `src/main.ts`: empty entry, no feature code.
- `.gitignore`: add node_modules/, dist/, test-results/, playwright-report/, Playwright output.
- `README.md`: "Commands" and "Preview on your phone": run `npm run preview -- --host`, then open
  `https://<Mac LAN IP>:<port>` on the same Wi-Fi and accept the self-signed cert warning once.
- Folder skeleton: empty `.gitkeep` in src/{state,ui,input,audio,scene,shot,paths,data,types},
  content/, public/assets/, scripts/, tests/{scene,paths,ui,e2e}/.

## Needs Darian
- The `.gitkeep` files sit in other owners' folders. One-time skeleton exception: empty files only.
- Setup commit and push of feat/portfolio before this branch is cut (PROGRESS "Next" 2 and 3).

## Contract changes
- None. src/types/ stays empty until M1-2.

## Acceptance checks
- [ ] `npm ci` on a clean checkout with Node 22 succeeds.
- [ ] package.json has exactly the six scripts. typecheck, lint, test and build exit 0; e2e exits 0.
- [ ] `three` and `gsap` versions have no `^` or `~`. No UI framework, tracker or paid package in deps.
- [ ] tsconfig.json has `strict: true`.
- [ ] `npm run build` writes `dist/index.html` plus hashed JS. dist has no server code, and
      `dist/index.html` has no external `<script src>`.
- [ ] test-runner's smoke test (`tests/e2e/smoke.spec.ts`, written by test-runner) passes in both
      projects: title "Hall of Fame", h1 visible, zero console errors.
- [ ] `npm run preview -- --host` serves the page over `https://` (on localhost and the LAN address).
- [ ] The PR description shows lint failing on a temporary `src/shot/frontdoor.ts` that imports
      `three` (file not committed).
- [ ] Every folder in the PRD "Folders and owners" tree exists.
- [ ] CI is green on the PR into feat/portfolio.
- [ ] Report records the shell's gzipped JS.
- [ ] Visual: no beat labels (no timeline). One shell screenshot per project.

## Out of scope
- Any hosting or deploy (decided in M7); Playwright or Lighthouse runs in CI.
- Contracts (M1-2), data or prerender (M1-3), renderer or scene code (M1-4).
- lil-gui, CSS or design, skill installs, scripts beyond the six names.

## Dependencies
- None. This task goes first, after the setup commit is pushed.

## Open questions for Darian
- None.
