# M2-A scene: check report (commit 3572fe1)

**Summary: FAIL (one item: FR-19 uncaught error). Everything else passes.**

Renderer: headless Chromium 1280x800 / 390x844. Screenshots use the WebGL2 fallback (`forceWebGL=1`, SwiftShader). WebGPU also initialised headless here, so the draw-call and console runs were repeated on WebGPU.

## Commands
- typecheck: PASS. test: PASS (6 files, 76 tests). build: PASS (prerender wrote 27 pages).

## Size
- dist/index.html entry (0.38 KB gz) and its assets contain no `WebGPURenderer`. No modulepreloads.
- The build has no scene import (main.ts does not import it yet), so the split was verified by bundling `src/scene/index.ts` behind a dynamic `import()` in a separate vite build (temp config outside the repo). Result: stub chunk 0.9 KB gz with 0 WebGPURenderer hits, scene chunk 872 KB raw / **234.6 KB gz** (WebGPURenderer inside). Only `src/types` mentions the scene folder, and only as types.
- Note: 234.6 KB gz exceeds 200 KB as a number, but it loads in the background after the front door, so it is not part of the "before playable" budget. Flag for M6 trimming.
- Assets per room: 0 bytes (primitives).

## Acceptance
1. Tests: PASS (not re-audited line by line; the suite includes the four named files).
2. Code split: PASS (see above).
3. FR-24: PASS. After init `built=[court]`. `attachRoom('projects')` twice gives `[court, projects]`. education/personal build nothing extra.
4. FR-22: PASS. `?quality=low` gives pixelRatio 1, shadows false, bloom false. `setQuality('high')` applied live (shadows true, bloom true) and logged exactly one `quality:changed {tier:high}`.
5. FR-19: PARTIAL FAIL. With navigator.gpu undefined and webgl getContext returning null, init rejects with `HallUnsupportedError` and the harness sets `data-error=HallUnsupportedError`. But one uncaught pageerror fires: `TypeError: Cannot read properties of null (reading 'getSupportedExtensions')` at `new WebGLExtensions` in `WebGLBackend.init` (three internal, from a promise that the renderer's try/catch in renderer.ts does not handle). Spec requires no uncaught errors. Suggest probing webgl2 before constructing the renderer.
6. Picking: PASS. Dense synthetic-pointer scans (8 px grid) at each end frame plus rotated yaws: tunnel signs (room press, work, research, projects), ball (room personal), jerseys e-1..e-3, frames (data, software, real-consumers), lockers w-1,w-2,w-3,c-1,c-2, tapes r-1..r-4 each emit a correct target. 0 clicks emitted more than one event. 6k+ drag gestures (30 px) emitted 0. Press room, empty space: none. Court end frame alone shows few of these; lockers needed a rotated camera to reach.
7. Budgets (low tier, draw calls / triangles): court 22/949, projects 14/87, work 12/73 (mobile 8/25), research 17/133, education 20/417, personal 20/1265, press 16/141. All within 60 / 100k. High tier max: court 53 dc, personal 2013 tris. Console: zero errors, zero deprecation warnings on WebGPU for all 7 places x 2 tiers. On forceWebGL only a Chrome driver perf warning ("GPU stall due to ReadPixels", from the headless GL driver, not three.js).
8. Visual: contact sheets below. No canvas text (the stats overlay is HTML), no green hues. Observations for the reviewer: court end frame shows the jumbotron and one bright sign block, tunnels are not clearly distinguishable; work room is very dark; a dark rectangle patch on the court floor (shadow) in court and personal at high tier; education is mostly black with jumbotron at top. Judge against the PRD storyboard.

## press 30 s timeout
Not reproduced. place=press loaded in 0.19 to 0.9 s on WebGPU and WebGL2, cold dev server and repeated. It looks like a one-off slow first compile or Vite dep optimisation on the dev's machine, not a hang. No evidence of a real hang.

## Minor
- Live `setQuality('high')` stats right after the call read 13 draw calls / 13 tris (bloom pass counts probably overwrite the scene counts); fresh high loads read correctly (e.g. 32/171 projects). Stats-only issue.

## Artifacts
artifacts/m2-a-scene/contact-1280x800-{high,low}.png, contact-390x844-{high,low}.png, shots/ (28 individual captures), results.json (per-place stats), scripts/ (check scripts).

## Round 2 (commit 1e1f953)
**Summary: PASS.** typecheck PASS, test PASS (7 files, 80 tests), build PASS. Dev server on 5193 (stopped after).
- FR-19: PASS. With navigator.gpu undefined and webgl getContext null, init rejects with HallUnsupportedError, `data-error=HallUnsupportedError`, zero pageerrors, zero unhandled rejections (listener installed), console only vite debug lines.
- Dark floor rectangle: gone at high tier on both WebGL2 and WebGPU (shots/r2-court-high-{desk,mob}-{webgl,gpu}.png). Honest note: no visible soft shadow under the ball and the rim is out of frame at the court end frame, so shadow presence there could not be confirmed by eye; stats report shadows=true.
- Live `setQuality('high')` then two frames and renderNow: projects reads 32 dc / 171 tris on WebGL2 and WebGPU, identical to a fresh high load (low was 14/87). Fixed.
- All 7 places x high/low, desktop on both backends, mobile on WebGL2: all reach ready, 0 console errors or warnings (excluding the SwiftShader "GPU stall" driver message).
- Code split: `npm run build` entry 0.38 KB gz, no WebGPURenderer in dist; scene not imported by main.ts (unchanged from round 1).
- Contact sheets regenerated: contact-{1280x800,390x844}-{high,low}.png. Script: scripts/r2c.mjs.
- Note: opening a high-tier page while another SwiftShader page is still open can exceed 90 s load; run sequentially (harness artefact, not an app bug).

## Round 3 (commit 2fd4d64)
**Summary: PASS.** typecheck PASS, test PASS (7 files, 83 tests), build PASS (27 pages). Code split holds: dist has 0 WebGPURenderer hits, entry 0.38 KB gz, main.ts does not import the scene. Dev server on 5193, stopped after.
- Captures: 7 places x 1280x800 and 390x844 x high/low, WebGL2 (SwiftShader), all ready, 0 console errors/warnings except one SwiftShader "GPU stall due to ReadPixels" on one court-high load. Contact sheets regenerated (4). Script: scripts/r3.mjs.
- End frames. work: lockers are visible down both walls (3 dim blue/purple columns per side plus two cream tags on the right), but very dark; same at 390x844 (narrower). education: all 3 jerseys at both sizes. court 1280x800: rafters line, jumbotron, press sign (white bar), west (red) and east (purple) tunnel signs at the edges; 390x844: rafters, jumbotron, press sign, 3 jerseys, tunnel signs out of frame as expected. Walk of Fame (projects): all 3 frames at both sizes.
- FR-19 PASS: HallUnsupportedError, data-error set, 0 pageerrors, 0 unhandled rejections. FR-22 PASS: low 14dc/87 tris, shadows/bloom off; setQuality(high) gives 32/171, shadows+bloom on, one quality:changed {tier:high}; attachRoom twice gives [court, projects].
- Picking (10 px grid, end frame + yaws 0, +-70, +-110, 180; lockers/tunnels re-verified): court jerseys e-1..3 and all 5 tunnels (projects, work, research, press, personal); projects 3 frames; work w-1..w-3, c-1, c-2; research r-1..r-4; education 3 jerseys + tunnels; personal ball+tunnels; press none (expected). 0 multi-emits, 0 drag-emits. Script: scripts/r3pick.mjs.
- Draw calls / triangles, high desk/mob: court 54/1709, 48/1657; projects 32/171; work 40/277, 30/157; research 39/265; education 48/1129, 46/1125; personal 48/1977, 42/1437; press 36/249. Low desk/mob: court 26/997, 20/945; projects 14/87; work 18/145, 8/25; research 17/133; education 20/417, 18/413; personal 20/1265, 14/725; press 16/141. All under 60 dc / 100k tris. results.json updated.
- ReadPixels: grep for readPixels, readRenderTargetPixels, toDataURL, getImageData in src returns nothing. Instrumenting WebGL2 readPixels shows 0 JS calls; the warning did not recur on 4 reloads with and without stats=1 (scripts/r3fr.mjs). So it is neither the harness stats nor the app render path; it is a SwiftShader driver message, most likely from Playwright's page.screenshot compositor readback (the one occurrence was in a run that took a screenshot). Not an app issue.
- Note for reviewer: work room is still very dark; lockers read as dim columns.
