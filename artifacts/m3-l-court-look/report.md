# M3-L court look: full check (perf measured at 39a1a47; final pass at c4c72c4)

## Final pass at c4c72c4 (tip of feature/m3-l-scene), after a targeted recheck at 15dda04

Summary: PASS. No failures. Perf numbers in the sections below stay labelled 39a1a47 except where stated.

### Targeted recheck at 15dda04 (main.ts: seek pauses the scene, quality read at start-up)
- m3l-look, wire2-intro, wire2-round2 (file and 2% limit unchanged), wire2-hardware and wire-scene (every spec that calls `__hall.seek`; wire-capture only runs with CAPTURE_DIR), both projects, --workers=1: 149 passed, 0 failed, 15 skipped (33 min).
- test.fail marks and their comment removed from m3l-look.spec.ts; the 0.5 limit kept. Repeat captures of `sign-press` and `end` pass on low, medium and high.
- wire2-round2 "/work camera matches the deep link" now passes on desktop and portrait (it failed at 39a1a47 with 2.68%). Tests that seek and then navigate or skip still get a live court afterwards.
- Quality fix proved with the scene chunk delayed 8 s at deviceScaleFactor 2: the slow page's URL is `/work` (query dropped) and its canvas pixel ratio is 1.5 (low), equal to the reference's 1.5. At 39a1a47 the same flow differed by 2.68% because the slow page rendered the high tier.

### Final pass at c4c72c4
1. Rebuilt. lint, typecheck clean; 523 unit tests pass; build ok.
2. New browser test, old-clock grain (m3l-look.spec.ts, WebGPU and `?forceWebGL=1`): the page clock is shifted one hour in an init script, /court at high is captured, and the mean neighbouring-pixel difference along rows is compared with a fresh page. Tip: passes on both (within 15%). Against 15dda04 (old formula) it FAILS on both: 1.82 with the clock +1 h against 4.54 fresh (noise collapses to stripes). It can fail and detects the bug.
3. New browser test, draw /court, go to `/` in the same session (pushState and popstate), shoot at once on high, WebGPU and WebGL. It counts API draws per frame for the first frames after the door starts to lift and requires at least 90% of a fresh page's draws at the same moment (a partly drawn court, which the warm-up slices make 6 objects at a time, would show fewer). Passes on both backends at the tip. LIMIT: it also passes against 15dda04, so it does not detect the old partly-warmed bug in this environment (software GL timing). It is a guard, not proven to catch that defect. A first screenshot-luminance version was dropped because it measured camera framing. Screenshots of the first frames after the lift show a complete court.
4. Perf recheck at c4c72c4, 6 runs, nothing else running, hardware GPU:
   | config | worst intro | intro runs >50 ms | worst aim | aim runs >50 ms |
   | high WebGPU | 16.8 | 0 | 16.8 | 0 |
   | high WebGL | 16.8 | 0 | 433.3 | 1 (773 ms after load; scene chunk done at 94 ms, canvas at 123 ms) |
   | medium, CPU 4x | 216.6 | 1 | 16.8 | 0 |
   | medium, CPU 4x, 8 more runs | 50 | 0 | 116.6 | 1 (505 ms; chunk 317, canvas 372) |
   So an intro frame over 50 ms occurred once in 14 medium-throttled runs (216.6 ms), and the high WebGL aim spike reproduced in 1 of 6 (433 ms). Both are single frames; the aim spikes land 0.4 to 0.65 s after the canvas attaches (renderer init and warm-up). Base had none in 12 high-WebGL and 6 medium runs, so they are not proven new, but they are not gone.
5. Sizes at c4c72c4 (gzip -9): scene chunk 241,406 B (base 234,601: +6,805 B = +6.65 KB); entry 14,185 B (base 14,161, +24 B from main.ts); paths 30,470; shot 5,999 (identical file). Draw calls and triangles on /court: high 66 / ~24,975; low 50 / ~4,591 (cap 60 calls, 100k triangles). Scene-dev's +7.06 KB uses another measure (the capture script's zlib number is 242,043 B); under 8 KB either way.
6. Final contact sheets replaced (final/contact-*.jpg, JPEG q82, 1.4 MB): the centre circle, keys, free-throw circles and three-point arcs show at the end frame on both tiers.
7. Full e2e (`caffeinate -is`, `--workers=1`) at c4c72c4: 484 tests, 398 passed, 0 failed, 86 skipped (43 min). Skips: 42 bot-playtest, 6 capture specs, 1 court-nav desktop swipe, 3 wire2-hardware portrait, 18 m3f narrow widths on desktop, 16 m3l-look on portrait (desktop-only by design).
8. Corrections to the check list below:
   - The grey box with a white frame at the foot of the `end` frame is the lit Press room corridor, not a hoop; both hoops are outside that frame.
   - Check 5 now PASSES (lines visible at `end` at 1280x800).
   - Checks 7 and 16 hold within one page load: two captures in the same page match at every tier. Captures from different page loads differ by the grain seed, as expected.
   - Check 4 on high still creates up to 9 pipelines after the warm-up (same as feat/portfolio; +1 on low); the look adds none.
   - Check 15 at 390x844: the lamps and both ribbons are in frame, but there are almost no beams.

---


(Superseded by the final-pass section just below: both failures here are fixed at c4c72c4.) Summary at 39a1a47: FAIL on 2 items, otherwise PASS. Everything else is at or better than feat/portfolio fa928e4 ("base").
1. Checks 7 and 16, repeat capture: at a held beat label the grain seed and haze keep running. Two captures 1.7 s apart differ by 3.3 (high) and 1.0 (medium) of 255; low (no grain, no haze) differs by 0.01. The spec says they are fixed when seeking. Real finding (src).
2. One existing e2e fails: wire2-round2 "locker room after slow scene: /work camera matches the deep link" (desktop, 2.68% against the 2% limit). It is not a camera bug and not an outdated value: see "The one e2e failure". The test is untouched.

All numbers: headless Chromium channel `chromium` (hardware GPU, Apple M1 Pro) for timing; the default headless shell for e2e. Scripts: tests/e2e/m3l-capture.mjs, m3l-perf.mjs, m3l-early-shot.mjs; specs: tests/e2e/m3l-look.spec.ts. Raw JSON next to this file.

## Standard checks at 39a1a47
- lint, typecheck: pass. Unit: 44 files, 510 tests pass. Build: pass.
- gz JS (gzip -9), same flags both builds: entry 14,161 B (base 14,161), 3D scene chunk 241,114 B (base 234,601: +6,513 B = +6.4 KB of the 8 KB allowed), paths 30,470 B (base 29,994), shot (front door) 5,999 B (identical file).
- Assets: no file under public/ differs from feat/portfolio (0 bytes added).
- Draw calls and triangles on /court (API-level count, includes post passes): high 66 calls / ~24,519 triangles; low 50 / ~4,135 (base: 54 / ~1,709 and 26 / ~997). Low is inside ADR-002 (60 calls, 100k triangles).
- Full e2e, caffeinate -is, --workers=1: 476 tests, 393 passed, 1 failed, 82 skipped (41.4 min). Skips: 42 bot-playtest (BOT=1), 6 capture specs (CAPTURE_DIR), 1 court-nav desktop swipe, 3 wire2-hardware portrait, 18 m3f narrow-width tests on desktop, 12 new m3l-look tests on the portrait project (desktop-only by design).

## The one e2e failure (wire2-round2.spec.ts:96, desktop)
- Measured 2.65-2.68% with the 2% limit; portrait 0.000%. On base the same flow gives 0.007%.
- Cause: the test passes `?quality=low` to the door page and to the deep-link reference. But the court chunk is delayed 8 s, and the app reads `window.location.search` when the scene initialises (src/main.ts:131 `chooseTier(readSignals(), window.location.search)`), after the visitor navigated to /work, which drops the query. So the slow page renders the auto tier (high on this machine: grain, haze, key-light gloss) and the reference renders low. Since M3-L the tiers look different in rooms (high has grain: two independent high captures differ in 7.1% of pixels by this metric; two low captures 0.000%), so the comparison now crosses tiers. The screenshots confirm: left has visible grain, right is clean.
- Verdict: an app quirk exposed by M3-L (the ?quality override is lost on a client route change before the scene is ready), not a camera or look regression, and not an outdated threshold. Fix belongs in src (read the override once at start-up). I did not change the test. I had briefly added `&quality=low` to its first URL; that was a no-op (MOTION already contains quality=low), so I reverted it. The file is as committed in 39a1a47, and the 2% limit is untouched.
- A like-for-like version is not possible without the src fix, because the test cannot keep the query through the navigation.

## Perf, real app (6 runs per config unless noted; 12 where asked), hardware GPU, nothing else running
Phases: aim (page load to shot, court loads and warms behind the door), intro (make to court), end (10 s). 60 Hz display: 16.8 = one frame.
| config | build | runs | worst intro frame | intro runs >50 ms | worst aim frame | aim runs >50 ms | end p95 / worst |
| --- | --- | --- | --- | --- | --- | --- | --- |
| high WebGPU | branch | 12 | 16.8 | 0 | 16.8 | 0 | 16.8 / 50 (one frame at exactly 50) |
| high WebGPU | base | 12 | 33.4 | 0 | 16.8 | 0 | 16.8 / 16.8 |
| high WebGPU (first batch) | branch | 6 | 83.4 | 1 | 16.8 | 0 | 16.8 / 16.8 |
| high WebGL | branch | 12 | 16.8 | 0 | 33.3 | 0 | 16.8 / 16.8 |
| high WebGL | base | 12 | 66.6 | 2 | 16.8 | 0 | 16.8 / 16.8 |
| medium, CPU 4x, 390x844 | branch | 6 | 33.5 | 0 | 16.8 | 0 | 16.7 / 16.8 |
| medium, CPU 4x, 390x844 | base | 6 | 50 | 0 | 16.8 | 0 | 16.8 / 16.8 |
| low, CPU 4x, 390x844 | branch | 6 | 33.5 | 0 | 16.8 | 0 | 16.8 / 16.8 |
| low, CPU 4x, 390x844 | base | 6 | 33.4 | 0 | 16.8 | 0 | 16.7 / 16.8 |
- Before the stall fix (earlier run): medium throttled 300 ms in 5/6, high WebGL 66.7 ms in 5/6, aim 100-117 ms once each on medium/low. After the fix none reproduce. The branch is not worse than base on any config now, and is better on high WebGL and medium.
- The scene-dev aim spike (283 ms on high WebGL, 133 ms before the fix): not reproduced in 12 branch and 12 base WebGL runs (worst aim 33.3 and 16.8). The one residual over-50 on branch is a single 83 ms intro frame in 1 of the first 6 high WebGPU runs; 12 more runs were clean (worst 16.8) so it is rare, about 1 in 18. Its position in the run is not recorded (spikes list is empty because the frame was in the intro phase, not aim).
- Aim: the scripts record aim-phase spikes with the scene chunk end time; there were none to place.
- Machine load: 6-8 during the timing batches (other agents idle), up to 20+ in the earlier batch.
- Early shot (shoot as soon as the button shows, ~1.1 s after load, warm-up still running; high, WebGPU and WebGL, 4 runs each): the door starts to fade 883 ms after the make on branch (base 883-900 ms), so the reveal waits no longer than base. Frames after the door was gone were full courts in every run (first frames show planks, lines and ball with no black holes; screenshots checked on WebGPU). Worst frame while shooting that early: 17 ms on branch (both backends), base 17-33 ms WebGPU and 33-50 ms WebGL. Floor luminance in the first frames is 63 (branch) against a constant 46 (base), the camera is moving; no frame is black. A luminance proxy cannot prove a partial draw; the screenshots are the evidence.

## Look unchanged from 63648c7
Same-tier captures at every beat label, 1280x800 and 390x844, both tiers, 63648c7 against 39a1a47: low tier mean difference 0.000 for every image (identical). High tier 2.4 to 3.4 of 255 per image, the same as the grain-only difference between two captures of one build (3.3). So the look is unchanged.

## Rooms against feat/portfolio (6 rooms, both sizes, high and low; sheets rooms-compare/)
- Locker room (work), Film room (research), Press room, Walk of Fame (projects): only the new vignette and, on high, grain differ (mean diff 0.0 to 3.4 of 255 at high, 0.00 to 0.48 at low); same geometry, camera and lighting.
- Rafters (education) and Shoot-around (personal) are views of the court itself, so they changed with it: education now shows the lit house, lamp clusters, beams, ribbons and crowd instead of the empty dark bowl (mean diff 12 to 28); personal shows the new floor planks and a lit tunnel mouth in the stands instead of the flat tan floor (3.5 to 15). Intended.
- No console errors in any room capture.

## Lighthouse accessibility, simple mode: 100 on /, /court and /work (?mode=simple).

## 16 acceptance checks
1. typecheck and tests: PASS. 510 unit tests, lint, typecheck clean. Label, duration, skip, damping and no-linear tests pass; skip leaves every level at 1 (paths tests).
2. Captures: PASS. Sheets final/contact-*.jpg: every reveal label, frontdoor crossfade and drop, /court deep link, `end` with forceWebGL, both sizes, high and low. Not capturable: frontdoor `end` (`__hall.seek('end')` always goes to the court, whatever the path); the reveal `dark` still shows that frame.
3. Lighting: PASS. Unit test "exactly one light can cast shadows" passes. Deep link vs reveal end: mean abs difference 4.08 of 255, which is the grain noise floor on high (e2e threshold 6); on low, identical.
4. No rebuilds: PASS for the look, with a note. Unit sweep of every RevealLight leaves material versions untouched. In the browser the build creates the same number of pipelines after the warm-up as feat/portfolio (+9 on high, +1 on low, WebGPU and WebGL), so the look adds none (e2e check 4 caps at those numbers). No frame over 50 ms through the intro on any config in the table above, except the one 83 ms frame (1 of 18 high WebGPU runs).
5. Floor: PASS (procedural, 0 bytes in public/). Planks are visible in the drop, dark and house frames; at `end` the planks are faint and the centre circle, half-court line, keys and a three-point arc are visible. No text, logo or green seen. Reviewer to confirm.
6. Crowd: PASS. Unit tests for draw calls, per-tier caps and points-only on low. Sheets: empty at dark, house and jumbotron; part full at rafters; full at end; silhouettes below, phone lights above; low shows phone lights only. Sway stops under reduced motion (e2e passes).
7. Grain and vignette: FAIL on the repeat match (see summary). One node, no new dependency, per-tier values (unit test pass), static under reduced motion (e2e pass). Two captures of the same label: low 0.01 (pass), medium 1.0 and high 3.3 against the 0.5 limit. The e2e tests for medium and high are marked test.fail so the suite is green and flips red when src is fixed.
8. Low tier grounding: PASS by sheets (soft blob shadow under the ball in the drop frame, hoop base has contact shading); unit test for blob shadows passes. Reviewer to confirm.
9. Ball match: PASS (paths unit test within 15%); the crossfade frames in the sheets show similar ball size.
10. End frame: PASS per Darian's decision. Unit tests: end pose matches END_FRAMES; 1280x800 shows the press, west and east signs, jumbotron, rafters and ball; Film room tunnel behind the camera at both sizes; 390x844 uses the jumbotron fallback (west and east signs out of frame).
11. Budgets: PASS except what I cannot test. 0 asset bytes; 3D chunk +6.4 KB gz of 8; entry and front-door chunks unchanged (entry 14,161 B equal to base, shot identical). High tier p95 16.8 ms (one vsync at 60 Hz) through the reveal and over 10 s at `end` on WebGPU and WebGL. `?fps=30` low in the paths harness: 12 runs (6 plain, 6 at 4x CPU), the intro plays (light sum dips to 0.4), longest frame 16.8 ms. Real app, low, 4x CPU: worst 33.5 ms. Darian's phone: not testable here (Darian reports it looks good on the phone).
12. Console and a11y: PASS. 0 errors and 0 deprecation warnings on WebGPU and WebGL except one 404 per run for /favicon.ico (index.html has no icon link). Lighthouse a11y 100 in simple mode.
13. Lighting caps: PASS by unit tests (beam, lamp, cluster and triangle caps per tier, effects at most 4 draws, low court 50 calls / 4,135 triangles, overdraw at every label and size, no beam contains the camera).
14. Order: PASS by unit tests (banks off at dark and house, order 1-4, crowd leaves 0 only when every bank is >= 0.99, levels never fall). Sheets: jumbotron at 1280x800 shows beams from several banks and no crowd; rafters shows both ribbons.
15. Lighting at `end`: PASS with notes (reviewer). Beams from all four banks reach the frame at 1280x800 and both ribbons are in frame at both sizes; no teal or green. Notes: the ceiling lamp clusters bloom very bright on high; the Rafters nav tile sits on a lamp cluster; the grey box at the foot of the end frame is the Press room corridor (both hoops are out of frame).
16. Haze: PASS for the drift cap (unit), off on low (unit), static under reduced motion (e2e). The repeat-capture part fails as in check 7.

## Things that look wrong in the sheets
- Correction (final pass): the grey box with a white frame at the foot of the `end` frame is the lit Press room corridor, not a hoop. Both hoops are outside that frame.
- At 390x844 the nav tiles cover the jumbotron and the signs; the floor is a thin strip.
- `dark` and `house` are nearly the same frame at 1280x800 (house starts at 0.25 s and only warms the floor).
- High tier: lamp clusters are very bright and the beams look milky in the jumbotron beat; low tier beams are flat blobs and no silhouettes (points only, by spec).
- Crowd silhouettes are very dark against the black under the stands; visible mostly as bumps.

## Could not verify
- Darian's phone at 30+ fps; the one-in-18 83 ms intro frame cause; position of a hypothetical aim spike (none reproduced); a partial court during an early shot beyond what screenshots show; checks marked "reviewer".
