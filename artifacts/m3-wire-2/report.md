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

## Round 2 (HEAD 6f8688c, includes 1d876ef)
Checks: lint, typecheck, 438 unit tests, build pass. Full e2e (3 workers): 300 pass, 13 fail, 49 skipped (bot); see the failures below.
New and strengthened tests: tests/e2e/wire2-intro.spec.ts (skip now asserts court within 1 s of the input; the unused sceneRendered sample is gone) and tests/e2e/wire2-round2.spec.ts.
- Skip proof: with the skip handler in src/main.ts disabled temporarily, 12 skip tests (pointer, key, wheel at frontdoor:drop, reveal:house, reveal:jumbotron, reveal:sign-press), the 3 paths-delayed tests and the skip-lit test all went red. Source restored with git checkout; `git diff src` is empty.
- Weak coverage: beats reveal:sign-projects, sign-work, sign-research, sign-press (natural end under 1.2 s away) are titled weak. They went red in the proof too, but they prove less.
- Paths chunk delayed 7 s, key, tap, wheel: court within 1 s, no door, before/after diff 0 to 0.05% when the chunk arrives. Pass (both projects, run with 1 worker).
- Scene chunk delayed 8 s, skip in hold, locker room, then the scene loads: /work matches the /work deep link (diff 0.007%). Pass.
- FAIL (portrait): a touch tap mid-reveal at the spot of any court nav button (all 6: projects, work, education, research, press, personal) opens that room (state room, URL /projects etc.) instead of staying on /court. The tap's pointerdown skips and the synthesized click then lands on the nav that has just appeared. Desktop mouse click and the Skip link: pass. Repro: portrait, `/`, make a shot, 1.9 s later touchscreen.tap on a nav button position (positions from /court). Spec M3-N check 5 says the skipping press does nothing. Owner: ui-dev (courtNav) or lead (main.ts).
- Court fully lit after skip (key at 2.2 s) vs /court deep link: diff 0.00% desktop, 0.05% portrait. seek(end) after a held beat: 0.00%. Pass.
- Exhibit and room deep links render (stage mean luma 0.015 to 0.137, not black); resize with an exhibit open: not black, restores. Pass.
- Old tests that now fail (not edited, owner lead to decide): wire-routes FR-8 motion and wire1-door back-to-/ tests click "Hall menu", which no longer exists on desktop since M3-N (stale, desktop and portrait). wire1-door "motion mode on /: ... after a make it is gone" and "Skip link removes the canvas" hold the scene chunk forever, and the door is now kept opaque until a court frame renders (W2 spec item 2), so the door never goes: stale vs the approved spec. The popstate and wire2 "back to /" tests failed once under 3 workers and pass alone (flaky under load).
- Test infra: with the scene or paths chunk held by a route that never answers, a failing test can hang in teardown for 15 min (seen 3 times); and a real mouse.wheel hung 15 min with 2 workers in parallel but passes alone. Run those files with --workers=1.

### Hardware GPU, same setup as before (6 runs each, cold, M1 Pro, WebGPU then forceWebGL=1)
- Aiming stall (frames over 50 ms from door mount to court warm): round 1 was one frame of 67 to 100 ms (WebGPU) and 133 to 150 ms (WebGL, one 1183 ms). Now 0 frames over 50 ms in 12 of 12 runs (worst 33 ms, median 17).
- Intro worst frame: round 1 17 ms. Now WebGPU 17 to 33 ms (median 17), 0 over 50. WebGL median 33 ms, with one run of 283 ms (a long task of 295 ms at about the second intro second), 1 of 6.
- First-click stall (183 to 233 ms): traced with the CDP profiler in 4 fresh browsers: 145 to 198 ms self time in one function, the audio gesture handler in the entry chunk (src/audio/audio.ts: `new AudioContext()` plus `resume()` on the first trusted press). Reproduced 4 of 4 in a fresh browser; it appears only on the first click of a browser process. Owner: ui-dev (create the context off the click path or earlier).

## Round 3 (HEAD fde8882, tap-through fix swallowSkipClick)
Passing after the fix, both projects: all 6 nav spots plus the Skip link (touch tap on portrait, mouse click on desktop) stay on /court; a tap that skips followed by a second deliberate tap on a nav button opens that room (the fix swallows one click only); after a keyboard skip the first tap works. New tests in tests/e2e/wire2-round2.spec.ts ("the click swallowed after a skip is only the one").

### Old tests changed (purpose kept, nothing loosened), for the reviewer
- tests/e2e/wire-routes.spec.ts "FR-8 motion": old `getByRole('button', {name: /Hall menu/}).click()` then `getByRole('link', {name: /Locker room/})`; new: click Hall menu only when it exists and is visible (phone), then click `nav.jumbotron a[data-room="work"]`. Reason: M3-N replaced the menu with the court nav on desktop. Rest unchanged.
- tests/e2e/wire1-door.spec.ts `leaveAndReturn`: same change (Hall menu on phone, else the court nav link to work).
- wire1-door "motion mode on /: ... after a make it is gone": old `expect #front-door count 0` right after the make with the scene held; new: state is not frontDoor, after 2.5 s #front-door count is 1 with computed opacity 1 (door held opaque), then releaseScene, then count 0 within 30 s and state court. Reason: W2 spec item 2.
- wire1-door "the Skip link removes the canvas too": old count 0 right after the skip; new: state court, after 1.5 s door count 1 and opacity 1, release, count 0 within 30 s.
- wire1-door "after a make: popstate to /": old `poll state == court` (5 s) with the scene held; new: state is `reveal` (the intro waits for the court), release the scene, poll court within 30 s; the final door assertion is count 0 after release (30 s). Reason: the intro now waits for the court.
- wire1-door "after the skip: popstate to /": final `#front-door count 0` now after releaseScene (30 s timeout), same reason.
- Hung requests: holdScene in wire1-door now stores held routes; releaseScene lets them through and removes the route; afterEach aborts anything still held, pass or fail.

### Full suite with --workers=1: could not be completed, no exact total
Shard 1 of 8 (`--shard=1/8`): 60 passed, 22 skipped, 1 failed. Shard 2 of 8: 18 passed, 2 skipped, 2 failed (27 min). Shards 3 to 8 were not completed. Each time, a failure was a test whose Playwright input or wait call (mouse.down, canvas waitFor, wheel) stopped answering and then ran about 15 min of wall clock before failing: court-nav "arrow keys" (passes alone: 6 of 8 repeats pass in 16 s, 2 of 8 stall), wire-scene "clicking a pickable" and "every room reachable by canvas click", wire1-door "after a make" desktop (stalled 16 min once, then passed alone), and earlier wire2-round2 wheel tests. All pass alone. The stalls land across a different test each run, appear with caffeinate on, and coincide with the long gaps between my tool calls, so I believe the machine or sandbox pauses while the browser is mid-run; I have not proved that and it could also be an intermittent renderer hang under software GL. Please do not treat the full-suite count as clean. Repro of the stall: `npx playwright test tests/e2e/court-nav.spec.ts --project=desktop --workers=1 -g "arrow keys" --repeat-each=8`.
Skipped groups: bot-playtest (needs BOT=1), wire1-capture and court-nav captures (need CAPTURE_DIR), 4 bot/capture tests per project. Checked after the changes, each run alone: wire-routes (all pass, both projects), wire1-door (all pass, both projects), wire2-round2 nav, swallow and keyboard tests (6 of 6 pass).

## Round 4 (HEAD 2f42151, spec v2)
Checks: lint, typecheck, 446 unit tests, build pass. Sizes: entry 13.8 KB gz (feat/portfolio 12.9 KB, +0.8 KB), shot 6.0, css 3.5, so door-ready JS about 23 KB gz (43 KB with pages); paths 30 KB and scene 234 KB stay lazy.
Full e2e, one run, `caffeinate -is`, --workers=1: 325 passed, 1 failed, 50 skipped (25.3 min). The one failure was my own guard in wire2-hardware (see below), not the app; the test now skips with a stated reason when no skip lands in the window.
Skips: 49 gated groups (bot-playtest needs BOT=1; wire1-capture, court-nav and wire-capture captures need CAPTURE_DIR) plus the portrait run of the hardware test (desktop only).
New tests: wire2-round3.spec.ts (Motion, Sound and Skip link pressed mid-reveal, mouse on desktop and touch on portrait: court within 1 s, and Motion switches to simple, Sound flips aria-pressed, mode stays motion; a wheel skip then a tap on a nav button opens the room): all pass both projects. wire2-hardware.spec.ts (channel chromium, ANGLE Metal M1 Pro, WebGPU, quality=high, scene chunk delayed 3.5 s, skip at 0, 100, 300, 600, 1000 ms after the court canvas attaches): in every run the door was opaque with lit pixels, the court matched the /court deep link (diff under 1%) and there were no console errors. Warm-up window: only the 0 ms offset landed a skip with the door still held (1 of 3 repeats; 2 to 3 door samples), the other offsets found the court already settled. I cannot reliably hit the window, so the claim "skip during warm-up is safe" rests on a marginal sample.
Changed old assertions: wire2-intro "real pointer, key and wheel" now requires the court within 1000 ms (was 8 s default); every Hall menu branch is removed from wire-routes FR-8, wire1-door leaveAndReturn, wire2-intro back-to-/ and wire2-round2 (the court nav is used at both sizes).
Hardware GPU, 6 runs each (M1 Pro, WebGPU / forceWebGL): aiming stall: 0 frames over 50 ms in 12 of 12 runs, worst 22 ms (WebGPU), 33 ms (WebGL), median 17. Intro worst frame: WebGPU 17 to 33 ms (median 17), WebGL 33 to 50 ms (median 33), 0 frames over 50 ms. First-click stall (audio context) 183 to 200 ms on the first run of each variant remains (owner ui-dev).
Contact sheets not refreshed: I did not re-capture or compare beats this round.

## Round 5 (source ea927dc: the door lifts only when the court is on the canvas)
Checks on the final tree: lint, typecheck, 446 unit tests, build pass. Entry chunk 13.8 KB gz (feat/portfolio 12.9 KB); shot 6.0, paths 30, scene 234 KB gz stay lazy.
Full e2e, one run, `caffeinate -is`, --workers=1: 328 passed, 0 failed, 52 skipped (26.3 min). Skips: 49 gated (bot-playtest needs BOT=1; wire1-capture, court-nav and wire-capture need CAPTURE_DIR) plus the 3 portrait runs of wire2-hardware (desktop only).
wire2-hardware.spec.ts replaced the timing-based test (the `hits === 0` skip is gone). It wraps GPUDevice.prototype.createRenderPipelineAsync in an init script (no app change) and holds those promises until released, and samples the court canvas every animation frame (64x40 mean colour via drawImage) against references taken from the /court, /work and reveal:dark pages. Skips with a message when no hardware WebGPU adapter exists.
- Test 1: skip link while the warm-up is held: state court within 1 s, exactly one #front-door, opacity 1, for 1.2 s (30+ samples); after release the first door-less frame equals the /court reference (distance 0.0), and there are no console errors.
- Test 2 (a) skip and (b) make: /work deep link, reload, locker room drawn, real history to `/` and back Forward onto `/`, compile held. Door stays one and opaque for 1.2 s; after release 49 (skip) and 67 (make) door-less frames were all nearest the court reference, never the locker room; (b) was still `reveal` at the release, then took more than 2.5 s to reach court (the intro played, not skipped).
- Fails on 9c8f7a4 (temporary worktree, removed): test 2(a) red "exactly one front door while the compile is held", test 2(b) red "the held door is opaque" (the bug). Test 1 was also red there at the first door-less frame (the first frame was not the /court colour), but the /court reference itself read black on that commit, so that red is less clean evidence. No temporary src edit was needed or made; `git diff src` is empty.
- Hardware GPU, 6 runs each (M1 Pro): WebGPU aiming worst frame 17 to 26 ms, intro worst frame 17 to 33 ms (median 33 ms in the output field is of the max list), 0 frames over 50 ms. WebGL aiming worst 17 to 50 ms (one run 50 ms), intro worst 33 to 50 ms, 0 over 50. Make to court: 4.60 to 4.62 s in 5 of 6 runs on each (one run per variant had no measurement), so about 4.6 s, unchanged from before.
Contact sheets not refreshed (no beat changed that I compared).
