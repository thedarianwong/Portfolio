# M3-W2 check at 79136b6 (merged with feat/portfolio 2dd160b): PASS (with findings)

Headless Chromium, macOS. GPU: SwiftShader (software Vulkan via ANGLE), WebGPU unavailable, so the WebGL2 path ran. Not a phone and not a hardware GPU.

1. lint, typecheck, test (434 pass), build: all pass.
2. Size: entry 13.5 KB gz (feat/portfolio 12.9 KB, +0.57 KB), shot 6.0 KB, css 3.5 KB. Door-ready JS 19.5 KB gz (39.4 KB with pages), budget 200. paths (30 KB gz, holds gsap) and scene (234 KB gz) are dynamic imports, preloaded after first paint, not needed for a playable shot. public/assets is empty (0 B per room).
3. e2e: tests/e2e/wire2-intro.spec.ts, 51 tests x 2 projects = 102 pass (6.4 min).
   - Real make: intro about 4.7 s wall, door removed at the end, state court, URL /court.
   - Skip by pointer, key and wheel at 5 front-door and 8 reveal beats: all land on the court, no door canvas, 0 console errors. Measured skip times were within about 100 ms of each beat.
   - Real Playwright mouse, key and wheel mid-intro, and the skip link: pass.
   - Hold skip with the scene chunk delayed 9 s: door present and opaque in every sample (lit pixels > 0), removed only once the court showed (about 5 s).
   - Scene chunk blocked (before and after the make): simple mode with the note, no door. Paths chunk blocked: lands on the court.
   - Deep links and simple mode never reach reveal. Switching to simple mid-intro is clean. Back to / after the make stays on the court.
4. M3-N check 7: nav is display:none at dark, house and sign-press and visible at end. The skip link is visible during reveal, never together with the nav. Pass.
5. CLS 0. Console errors: 0 in all runs. Lighthouse a11y in simple mode: NOT RUN (time); the simple-mode DOM is unchanged by this diff.
6. Frame times, software GL, 1280x800:
   - Aiming as the court loads: max frame about 800 to 1750 ms in the load phase (scene init and warm-up, once). Aiming and idle afterwards: 17 ms.
   - Intro, main app (rAF gaps): low tier max 100 to 200 ms with 63 to 65 frames over 50 ms; high tier max 183 to 200 ms with 47 frames over 50 ms.
   - paths-harness (maxFrameMs now resets per playIntro, 20 runs): low 100 ms x4, fps30 83 to 150, high 167 to 200, forceWebGL 83 to 250.
   - The 216 ms stall is not isolated: about 100 to 250 ms spikes occur in several runs, but software rendering is slow throughout, so this proves nothing about phones. Needs a real GPU or phone.
7. Findings:
   - The load-phase stall of 0.8 to 1.75 s while the visitor aims (scene init). Owner scene-dev/lead. The earlier warm-up does not remove it on software GL.
   - Seeked beats frontdoor:drop and reveal:dark/house show a bright orange floor (the contact sheet "dark" beat is not dark). It may come from seek state, not playback. Owner camera-dev. Please judge it.
8. Contact sheets: artifacts/m3-wire-2/contact-1280x800.png and contact-390x844.png (14 beats plus end each; raw frames in raw/).

Could not test: Lighthouse, a hardware GPU or phone, a real swipe make in the intro specs (the shoot control was used; swipe is covered by wire1-door), real 3G throttling (a 9 s route delay was used).

## Follow-up: hardware GPU frame times and Lighthouse (supersedes the SwiftShader numbers above)
Setup: headless Chromium channel `chromium`, ANGLE Metal Apple M1 Pro (WebGL), WebGPU adapter apple / metal-3, 1280x800, cold context per run, headless rAF 60 Hz (17 ms = one frame). Other apps were running, so medians are listed.
- Main app, WebGPU, 6 runs: while aiming (door mount until the court is loaded and warm) the worst frame is 67 to 100 ms (median 83), exactly one frame over 50 ms per run, at about 190 ms after load. Through the intro (reveal, from the make to the court): worst frame 17 ms, 0 frames over 50 ms in all runs.
- Main app, `?forceWebGL=1`, 6 runs: aiming worst 133 to 150 ms (median 150; one run 1183 ms), one frame over 50 ms per run. Intro: 17 ms, 0 over 50.
- The aiming stall is the scene chunk parse and eval plus createScene: the long task (70 to 120 ms) starts about 30 ms after the chunk download ends. No frame over 50 ms appears later in init, attachRoom or warmUp (the chunk of the work after the first stall is async). The 1183 ms outlier came with a 1142 ms long task at the same spot, once in 6 (cold shader or disk cache).
- A separate stall of 183 to 217 ms (long task 190 to 235 ms) occurs on the first shoot click in 1 of 6 (base), 3 of 15 (this branch). It is in the shot phase, before the intro, and is not warmUp. Likely the first shot (audio or first flight); not investigated. Owner: ui-dev or scene-dev.
- warmUp compared with 65453b5 (before warmUp, renderNow behind the door), 6 runs each: aiming worst 67 to 83 ms vs 67 to 100 ms, and the same one frame at about 190 ms; the first-click stall is the same. warmUp makes no measurable difference on this machine, and it causes no regression.
- paths-harness (maxFrameMs resets per playIntro): `quality=low&fps=30` WebGPU 10 runs: 17 ms every run (max 17, median 17). low 5 runs, high 5 runs, low+fps30+forceWebGL 5 runs: 17 ms in all. The one-off 216 ms stall did not reproduce in 25 runs.
- A desktop M1 Pro is not a mid-range phone; phone numbers remain untested.
- Console: only `favicon.ico` 404 (no favicon in the repo, not from this change).
- Lighthouse a11y in simple mode (/, /court, /work): 100 and 100 and 100, 0 failed audits.
- `reveal:dark` showing the floor lit is the deliberate 0.1 work light, not a bug. This supersedes finding 7's second item.
