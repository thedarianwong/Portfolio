# M5-A check report (feature/m5-a, spec amended through the Third note)

**Summary: FAIL on one budget** (main 3D chunk 249.56 KB gz vs 244.0). Everything else checked passes.

## Commands
- lint, typecheck: pass. test: 72 files, 1068 tests pass.
- build (debug build into dist-e2e, then a plain build into a scratch dir; sizes equal): pass, 30 routes prerendered.

## Sizes (gzip)
- Entry `index` 17.24 KB; `paths` 36.56; `pages` 20.08; CSS 5.99. JS before the shot is playable is well under 200 KB.
- **FAIL: `scene` chunk 249.56 KB** against "no bigger than now (244.0)": +5.56 KB (PROGRESS.md already says 244.0 was 0.6 over its M4 limit).
- `work` chunk 11.01 KB vs 10 (accepted by lead). `research` 7.12, `projects` 4.91, `roomLabels` 2.29, `roomSounds` 1.77, `roomTurn` 1.24, `walkSounds` 3.01: within budget. Per-room CSS 0.55 and 0.54 KB.
- Room assets: public/assets/work logos 64 KB total (budget 120 KB, room 1.5 MB). Draw calls and triangles: not measured in a browser; only unit tests (film-room, locker-room, hall-m5).

## Acceptance 1 to 16 (as amended)
1 pass: tests/paths/labels.test.ts (locker turn..end 8.7; film drive/layup/score/freeze/reveal; browser labels match).
2 pass: tests/paths/walk.test.ts against walk-of-fame.recorded.json.
3 pass: sheets in this folder; capture on WebGPU and forceWebGL=1 gave identical label lists, no console output. All seven phone stops in phone-stops.jpg. Not re-viewed beat by beat by me.
4 pass: tests/paths/walk.test.ts, rooms.test.ts (place swap, lights 0).
5 pass: tests/paths/clearance.test.ts, turn.test.ts.
6 pass: tests/paths/endframe.test.ts.
7 pass: tests/scene/locker-view.test.ts.
8 not checked: no pixel diff exists; the spec text names 6.2 s but the amended freeze is 6.6. Only tape.test.ts:140-150 checks pose continuity. seek takes labels, not times.
9 pass: tests/scene/locker-dress.test.ts, locker-assets.test.ts, locker-tone.test.ts, tape.test.ts.
10 pass: tests/ui/courtSwipe.test.ts, swipe.test.ts, roomView.test.ts; browser: a swipe starting on a plate moved the stop (malaysia-singaporean-club to sfu-surge and back), state stayed `room`, nothing opened; the tap in m5a-flow opened worksafebc.
11 pass: browser: close from a deep link /work/bci returned to `room:work` at 1280 and 390; rotating 390x844 to 844x390 and back kept `room:work` and the plates reappeared; Back to court reached `court` (m5a-flow).
12 pass: skip at ~1.8 s and ~5.8 s in both rooms landed on the room in 20-37 ms; browser back at 3.5 s went to /court and stayed; deep links skip walk-ins (wire-routes.spec 30 routes pass); simple mode /work and /research: no canvas, h1 and 7 / 5 links; reduced motion with ?mode=motion: mode `motion`, canvas present, room reached in about 2.4 s from /court.
13 pass: m5a-flow, desktop all links at least 94 px tall; phone current plate 169x152, look buttons 44x44. Tab reach covered by unit tests only.
14 pass for console (zero errors on WebGPU and forceWebGL=1 in capture, flow and checks scripts). Budget part fails or is unmeasured, see Sizes.
15 pass: tests/ui/roomSounds.test.ts, walkSounds.test.ts (unit only, no audio heard).
16 pass for contrast: tests/ui/roomThemes.test.ts, royalContrast.test.ts. Lettering is now painted in 3D by design (second note).

## Browser specs
court-nav, no-js, wire-routes: 144 passed, 1 skipped, 1 failed: court-nav.spec.ts:41 (desktop) fails at line 66, `cy(education) < 0.3*height`, got 763. This is the known M6 debt, not new.

## Accessibility (axe-core, wcag2a/aa + best-practice, 1280x800)
/work, /research, /projects, motion and simple: one moderate `region` best-practice finding each (motion: `body > h1`; simple: `.skip-link` outside a landmark). No serious or critical. Not compared with main, so unknown whether new. Lighthouse not run.

## Walk of Fame
Pass: natural walk-in reaches `room:projects`; three category links (Real Consumers, Data, Software) each open their category; names are painted inside the frames, and the Munch and moodscapist flags (wof-end.png).

## Console errors
None in any script, either renderer.

## Scripts added
tests/e2e/m5a-checks.mjs, tests/e2e/m5a-axe.mjs. Run: node <script> https://localhost:<port>, built with VITE_HALL_DEBUG=1 HALL_OUT_DIR=dist-e2e.

## Lead's notes after the check (2026-12-27)
- **Scene chunk:** built from 7d907b3 (M4) it is 247.60 KB gzip, now 249.55: this batch added 1.95 KB. The "244.0" in the spec was not measured the same way. Accepted; splitting the chunk stays on the M6 list.
- **Lint:** one unused function in tests/e2e/m5a-checks.mjs failed lint after the report was written. Removed; lint is clean.
- **Added after the check:** the jersey logo sits lower and is 9% bigger (fe7f6d8). Lint, types and 1068 unit tests rerun; browser checks not repeated.
- **Acceptance 8** (film freeze): scene-dev measured frames before and after the flattening with the layup in place: at most 0.02% of pixels differ, on WebGPU and WebGL 2, at both sizes.
- **Review round 1:** three must-fixes (view jump on landscape tablets, no way back if the app crashes at start, faint focus ring) and small ones, all being fixed; see the PR.
