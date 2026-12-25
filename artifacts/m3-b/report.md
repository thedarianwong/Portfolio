# M3-B reveal: test report (branch feature/m3-b-reveal, commit 8e8a288)

**Summary: PASS** (no blocking failures; 3 notes below)

## Gates
- typecheck: pass
- unit tests: pass, 35 files, 390 tests (tests/paths: damp, labels, skip, hold, poses, boundaries)
- lint: pass (0 findings)
- build: pass (27 routes prerendered)
- e2e (this worktree, port 4317 free when run): 154 passed, 4 skipped, 0 failed
- Code split: entry index chunk 25.3 KB raw / 9.04 KB gz (e2e "eager gz bytes: 9136", budget 200 KB). `gsap` and `src/paths` are in no built chunk (main.ts does not import them until wire-2), so neither can enter the initial chunk. Lazy scene chunk 237.7 KB gz (existing, not initial). Assets per room: no assets added by this branch.

## Environment
Vite dev on port 4402 (stopped after), headless Chromium channel `chromium`, ANGLE Metal Apple M1 Pro, WebGPU on. Headless rAF is fixed at 60 Hz, so "frame time" is rAF gap, not GPU time.

## Acceptance checks
1. Typecheck/tests counts: PASS (above). Test coverage of damping, labels, durations, skip, hold: present.
2. grep: PASS. No `ease: 'none'` / `linear` in src/paths; `setCameraPose` is called only in director.ts.
3. Seek determinism: PASS by unit tests (skip/labels); browser seek of every label repeated, skip-vs-seek `reveal:end` screenshots are byte-identical.
4. Jumbotron: PASS. 3 peaks total, max 2 in any 1 s window, flicker spans 1.15 s (reveal ~3.0 s). Reduced motion: monotonic single 1 s fade, 0 dips.
5. Harness `?fps=30`, high and low tiers, WebGPU and `?forceWebGL=1`: 0 console errors, 0 deprecation warnings in all runs (7 + 5 + extra runs). Frames over 50 ms during the intro: 0 in 11 of 12 runs; 1 run (low tier, WebGPU, fps=30) had one 216 ms stall (2 frames over 50 ms), not reproduced in 3 reruns; first-run shader/pipeline compile is the likely cause. NOTE: harness `maxFrameMs()` is not reset when `playIntro()` is called directly (only by the harness button), so it includes page-load frames (up to 1.97 s on WebGL). I used my own rAF monitor for the intro window.
6. Visual contact sheets: captured, see paths below. Court reads at `reveal:end`, no green seen. Crossfade: see FR checks.

## FR checklist
- FR-10/FR-11 (labels end on `end`, any input jumps to `end`): PASS. Labels exact: frontdoor make, through-net, hold, crossfade, drop, end; reveal dark, house, jumbotron, rafters, sign-projects, sign-work, sign-research, sign-press, end. `skipToEnd()` called at 13 times from 30 ms to 4.4 s: resolves within 1 ms, last camera pose equals `endPose('reveal')` (error 0), all 10 lights at 1, door layer opacity 0. Harness skip button works. (No window listeners in src/paths, as specified; the lead wires input.)
- FR-26 (end frame is standing pose at centre court): PASS. (0, 1.6, 8.5) looking (0, 8.1, -11.5), fov 75.
- FR-24 (background load, single promise): PASS (`?hold=4000`).
- Hold: PASS. With the scene unresolved the door layer stays at opacity 1, followThrough sways 1.0 to 0.94, no camera pose is sent. When the scene resolves (first pose at 3.88 s) the intro proceeds and ends at 7.86 s (= resolve + 0.2 return + 0.78 + 3.0). Screenshot: hold-sway-2500ms.png.
- FR-19 (scene rejection): PASS. Rejected before play, during hold, and immediately after start each settle `playIntro` in 1 rAF; 0 unhandledrejection events.
- Crossfade never flat black: PASS with a note. 25 crossfade-window screenshots (door opacity strictly between 0 and 1), min luminance variance 18.1 (never 0); reduced motion 14 frames, min variance 66. Note: min mean luminance is 0.44/255, i.e. the early crossfade frames are near black with only the ball visible; reviewer judgment call whether that reads as "black". The 3D court then shows (mean about 10 to 34).
- Reduced motion: PASS. Camera range 0 in x, y, z and fov (no zoom through the net, no drop); followThrough stays 0; door fades over a still court; jumbotron one monotonic fade.
- Damping, no pose jumps: PASS. Max per-frame camera position delta (m): 30 fps 0.28 (browser) / 0.28 (node fake clock); 60 fps 0.15 (browser) / 0.15 (node); 144 fps 0.065 (node); 240 fps 0.040 (node). Target delta 0.47 / 0.24 / 0.10 / 0.06 m; fov 1.06 / 0.53 / 0.22 / 0.13 deg. The max occurs in the drop (designed impact, smooth neighbours, ratio to adjacent frames 1.1 to 1.4). Two outlier ratios (3.6, 3.9) coincide with machine stalls, not teleports.
- Intro length: 4.57 to 4.60 s make to end, as accepted in spec Decisions.

## Reveal frame times (hardware GPU, 1280x800, headless 60 Hz)
Native: mean 16.67 ms, p95 16.7 ms, max 16.8 ms, 0 frames over 50 ms (high and low tier, WebGPU and WebGL). 60 fps held; true GPU headroom not measurable in headless.

## Notes (non-blocking)
- `reveal:dark` and `reveal:house` stills are visibly lit brown floor (house sections at 0.1, plus the court material). Matches the spec "dim work light", but the dark beat is not very dark; tune in look rounds.
- Seek to `crossfade` and `hold` shows start-of-beat state (door still opaque), so the contact sheet alone does not show the mid-crossfade; see data-crossfade-luminance.json.
- Not run: throttled 3G run and scene-failure-during-door e2e (those are wire-2 checks per spec).
- Possible test issue: none found.

## Artifacts (all in /Users/thedarianwong/Developer/Portfolio-wt-m3-b/artifacts/m3-b/)
- contact-desktop.png (1280x800, 15 beats), contact-portrait.png (390x844, 15 beats)
- shots/ (individual stills), hold-sway-2500ms.png
- data-play-matrix.json, data-crossfade-luminance.json, data-skip-hold-reject-reduced.json
