# m6-hall check (feature/m5-d-popup, tip 6dcb2e6, debug build dist-m6-final)

Summary: INCOMPLETE, no product failure found. Passed: all checks listed below. Not finished: the /projects walk-in matrix (stalled under machine load 30+) and 7 suite failures not yet rerun.

## Failures and gaps first
- Full e2e suite (both sizes): 440 passed, 85 skipped, 7 failed. Failures: court-nav.spec.ts:44 (desktop), wire2-hardware.spec.ts:171 (desktop), and four wire2-intro tests plus CLS (portrait: lines 105 x2, 138, 268, 335). Run while other agents loaded the machine (load 10 to 30). NOT rerun, so cause unconfirmed (timeouts suspected, not proven). wire2-hardware "court reference is black" is the known headless issue.
- /projects checks at desk high: way in by menu, tunnel tap (8.8 s walk-in) and deep link passed. Desk medium: way in, deep link and seek of every label (turn..crown walkIn, end court) passed. The later steps (Skip, Back, reduced motion, simple mode), phone low and both forced-WebGL runs did not finish (script stalled under load; I killed it). Not tested: Skip/Back/reduced motion on /projects, phone low, WebGL 2 forced.
- m3l-look check 4 (no on-screen pipeline in walk-in) not rerun on this build.
- Preview does not serve 404.html for unknown paths (SPA fallback, status 404 but index page); the host rule could not be tested locally.
- Production build __hall check, sizes below. Lighthouse and phone fps not checked.

## Passed
- Cases inert (tests/e2e/m6-hall-checks.mjs cases, low tier): pointer scan found hand cursor only near the three frame links (0 elsewhere) at 1280x800 and 390x844. 59 and 45 clicks/taps on non-frame points: left room 0, dialogs 0, focus moved 0 (four phone taps at y=90 hit the real Hall menu button, which is expected). Three frames open their pop-ups (real-consumers, data, software). Tab order: Back to court, Hall menu, Motion, Sound, three frames, In this room, then Skip; no case or canvas stop.
- No pop (screencast frame diffs, 390 wide, low tier), walk-in and direct link, trophies.glb normal, 3 s slow, blocked: largest frame change after arrival 1.5 to 1.8 times the median in all six runs; 0 console errors. Caveat: small frames (130 px) limit sensitivity.
- 404.html with scripts off at 390, 320, 1280: status 200, readable, no sideways scroll, 7 of 7 links visible. Scripts on: text unchanged after 6 s, no canvas, axe 0 violations. 7 links all 200; clicking Hall of Fame goes to /projects.
- Built pages: 38 html files, each exactly one description, 4 og tags, no PLACEHOLDER in any head.
- _headers present in dist-m6-final and in the production build root (dist-m6-prod); 404.html also present.
- Production build (dist-m6-prod): no `__hall` in any JS; debug build has it in one file.
- axe /projects, motion and simple, 1280 and 390: 0 A/AA; one best-practice "region" note each.
- Console errors: 0 in every script that finished.

## Sizes
- Hall room: trophies.glb 26.7 KB (assets/hall total 28 KB), projects chunk 9.3 KB gz, projectsPaint 3.2 KB gz. Far under 1.5 MB. JS before the shot: not remeasured here (chunks unchanged by this task per the build; not verified).

## Contact sheets
None made this round (no PNGs in git; lead's commit 6dcb2e6 has the room sheet).
## Files
tests/e2e/m6-hall-checks.mjs (new) and a projects option in tests/e2e/m5b2-checks.mjs are uncommitted. Only this report is committed.
