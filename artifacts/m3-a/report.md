# M3-A check: feature/m3-a-shot  -- PASS (with 2 non-blocking notes)

| Check | Result |
| --- | --- |
| typecheck | PASS |
| unit tests | PASS, 22 files / 253 tests |
| lint | PASS (no output) |
| build | PASS (27 routes prerendered) |
| e2e (full) | PASS, 154 passed, 4 skipped, 0 failed (desktop + portrait) |
| Bundle | entry index 8.0 KB gz + pages 20.1 KB gz; wire-split e2e: eager 8113 B gz, no WebGPURenderer. scene chunk 237.7 KB gz is lazy (pre-existing, not initial). src/shot is not wired into main.ts yet (wire step 1), so initial JS is unchanged |
| src/shot size | 6.2 KB gz bundled (esbuild, minified); 14.98 KB gz concatenated raw source. Budget 15 KB: PASS either way |
| src/shot imports | only ./ and ../types. No three, gsap, src/scene, __hall. No 'none'/linear in src/shot (grep clean) |
| Assets | 0 bytes |

## Spec FRs / acceptance
1. Tests + counts: PASS (shot-outcome, shot-arc, frontdoor-events, reveal-lights, shot-feel in tests/scene).
2. Make rate: asserted by unit test (passing; ~75% first try, >=95% within three per spec).
3. Imports/size: PASS (above).
4. Events: PASS (frontdoor-events tests; live harness: 5 releases gave exactly 5 shot:taken and 5 shot:landed, no extras).
5. Idle 0 rAF / resize at 390x844 and 844x390: covered by unit tests (pass); stills rendered at both sizes with no error.
6. Feel: shot-feel tests pass (shake cap, <=3 flashes per 1 s, reducedMotion gives no shake and no flash). No linear tweens (grep).
7. Paused resize: PASS. setPaused(true), 390x844 -> 844x390: court frame on screen, mean luminance 0.14 (not black). artifacts/m3-a/paused-resize-sheet.png
8. Light levels: PASS. lights=0 fully dark; house shows arena section only; 1 shows everything. 0-to-1 sweep (21 steps x 10 lights + render): software GPU max 47.4 ms; hardware GPU max 17.9 ms. Both under 50 ms.
9. Visual: PASS. idle, aim, flight, rim, swish, miss, hint, followThrough 0/0.5/1 at both sizes. No canvas text, no green seen.
FR-2/3/4/25: pass per tests and stills; ghost arc after 5 live misses confirmed (door-d-misses5-ghost.png, subtle blue multiple-exposure, creative and faint).

## GPU
Scene captures used SwiftShader (software, "ANGLE Vulkan SwiftShader"). Hardware GPU IS available headless via channel 'chromium' (Apple M1 Pro, Metal); the 50 ms sweep was re-run there (17.9 ms max). Real phone frame time still needs a real device.

## Notes (non-blocking)
- src/shot/harness.ts:79-90: `?misses=n` fires releases on a fixed 2600 ms timer, but a shot lasts longer, so releases are dropped while a ball is in flight. Only 3 of 5 landed, so the ghost arc never showed through the URL param. Dev harness only; the real flow works (I verified with sequential releases, 5 misses then ghost). Suggest waiting on shot:landed instead.
- followThrough(1) renders a fully black frame (by design: dim fade to black at end, frontdoor.ts:108; hands off to M3-B crossfade). Confirm that is intended.

## Console errors
None (pageerror/console.error across all harness pages, both sizes).

## Artifacts (all in /Users/thedarianwong/Developer/Portfolio-wt-m3-a/artifacts/m3-a/)
door-sheet-d.png, door-sheet-p.png (contact sheets; portrait montage is padded), scene-lights-sheet-d.png, scene-lights-sheet-p.png, paused-resize-sheet.png, plus individual door-*/scene-* PNGs.

## Round 2 (fe797ec): PASS
- typecheck, lint, build pass. Unit tests: 23 files / 258 tests pass. Full e2e: 154 passed, 4 skipped, 0 failed.
- followThrough(1): not flat black. Ball visible at centre (max luminance 0.52, sd 0.021 desktop / 0.038 portrait, mean 0.002 / 0.006). The frame is still very dark overall (dim 0.45 over a dark scene); the ball is the only lit element. Flag for the look round if more is wanted.
- ?misses=5: 5 shot:taken at both sizes (harness fix confirmed). Ghost arc stage still renders. No page errors.
- Regenerated door-sheet-d.png and door-sheet-p.png (idle, aim, flight, rim, swish, miss, hint, misses5, follow 0/0.5/1). Run on hardware GPU (channel chromium).
