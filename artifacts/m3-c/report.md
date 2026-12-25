# M3-C check report (feature/m3-c-input-audio @ b8b96bc)

Summary: PASS. e2e now 154 passed, 4 skipped, 0 failed after the stale skip-control assertion was changed from button to link (commit "test(m3-c): skip control is a link per spec").

## Commands
- typecheck: PASS. test: PASS, 21 files, 249 tests. lint: PASS. build: PASS (27 routes prerendered).
- e2e: 152 passed, 4 skipped, 2 failed: tests/e2e/wire-modes.spec.ts:25 (desktop and portrait),
  `getByRole('button', { name: 'Skip to the court' })`. The spec makes the skip control a link (`<a class="skip-court" href="/court">`, src/ui/skip.ts:17-19),
  so that test is wrong, not the code. It needs `getByRole('link', ...)`. tests/e2e is not ui-dev's folder: the lead or test-runner should fix it. Not edited here.

## Size
- Initial entry chunk dist/assets/index-*.js: 9.04 KB gz (budget 200). scene chunk 237 KB gz is lazy (not before playable).
- src/input + src/audio bundled alone (esbuild, minified): 2,900 B gz (budget 10 KB). No three/gsap/shot/scene in it.
- Imports grep: input/audio import only ../types, ../state/mute (+ own files). ui files import only ../types and ../state/mute.
- Note: src/input and src/audio are not imported by main.ts yet (lead wiring), so they are not in the entry chunk today.
- Assets: 0 bytes added.

## Acceptance checks
1. typecheck/test counts: PASS (above).
2. FR-1: PASS. Space hold on body or shoot control gives one onRelease (angle/power in range); mouse drag works; touch tap/click quick shot works (surface separate from control).
   Space on mute toggle, mode toggle: 0 shots. Escape during hold: cancel, no release. Arrow keys change angle (0.2 after two presses).
   Caveat: a very slow drag (8 px per 40 ms) released with power 0 (src/input/swipe.ts) is still reported as a release with power 0. Not tested for touch swipes beyond tap.
3. Tab order: PASS. skip link, shoot, motion toggle, sound toggle. Skip works by mouse click and tap, lands on /court. Enter on skip link not separately driven (native anchor).
4. FR-20: PASS. AudioContext count 0 on load and after synthetic (untrusted) events; one context created after a real key/click, state running. Master gain value not read in browser (unit tests cover it).
5. FR-21: PASS. Starts muted ("Sound Off", aria-pressed=false), toggle visible on front door and simple mode; stored in sessionStorage hall:muted; survives reload in same tab; new tab starts muted. 50 ms ramp not measured in browser (unit test only).
5b. Decision (a): COULD NOT TEST in browser (no wired make); unit test in tests/ui/machine.test.ts passes.
6. FR-16/17: PASS. ?mode=simple and prefers-reduced-motion at /: 0 canvas, no shot-door controls, no scene chunk requested, AudioContext 0 even after gestures.
   Deep links /work and /court (preview build): load, no door, no skip link, no console errors.
7. onAnyInput arming: PASS (unit test); not browser tested.
8. Imports: PASS.
9. Visual: PASS. Contact sheets desktop-1280x800 and mobile-390x844: idle, skip focus, shoot focus, keyboard-meter aiming, hint after 5 misses, mute. Focus rings visible. Hint and meter driven through real createShotControls with a test bus.
   Mute-on state: desktop-7-sound-on.png and mobile-7-sound-on.png (simple mode: desktop-8-simple.png). contact sheets built from the first six only.
- Lighthouse a11y, simple mode: 100, 0 failed audits.
- Console errors: none on the front door, simple, reduced motion, preview deep links. (Vite dev server 404s on deep links are dev-server only.)

## Quick shot (unspecced)
Behaves: Enter on shoot control = one release at power 0.65 (not doubled by the click it triggers); mouse click and touch tap likewise. Accessible: native button, accessible name "Shoot", aria-describedby help text mentions Enter. Minor: help paragraph is long on mobile.
Gotcha for the lead: if the swipe surface contains the shoot control, a click on the control is read as a drag and cancels. Surface must be the canvas, separate from the controls.

## Artifacts
artifacts/m3-c/contact-desktop-1280x800.png, contact-mobile-390x844.png, individual PNGs, lighthouse-simple.json, probe*.mjs.

## Round 2 (commits 8c18c52, b55407c)
Summary: PASS.
- typecheck PASS; vitest PASS; lint PASS; build PASS (27 routes); e2e 154 passed, 4 skipped, 0 failed.
- Size: entry index chunk 9,009 B gz (budget 200 KB); scene chunk lazy; assets +0.
- Browser (headless Chromium, artifacts/m3-c/round2.mjs, shoot control placed INSIDE the swipe surface, dev server, no console errors):
  - Mouse drag, held still 400 ms, released: 0 releases, 1 cancel (no shot, no miss).
  - Mouse click on Shoot: exactly 1 release, source 'pointer'. Touch tap (mobile): exactly 1 release, 0 cancels.
  - Enter on Shoot: 1 more release, source 'keyboard'.
  - Mute: starts muted (aria-pressed false), toggle -> true, sessionStorage hall:muted='0', survives reload; audio.ts no longer writes storage (toggle is sole writer; gain ramp covered by unit tests, not read in browser).
- Note: a scripted instant flick via Playwright mouse (no real time between moves) is cancelled, an artifact of synthetic timing; not a finding.
