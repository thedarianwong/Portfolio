# M2 wire perf audit (feature/m2-wire @ b74c7f5)

Build: `HALL_OUT_DIR=dist-perf npm run build`, preview on https://localhost:4347. Lighthouse 13.9.1 (devDependency), headless Chrome for Testing 1260, default mobile profile (simulated 4x CPU, slow 4G), `--preset=desktop` for the desktop run. Summaries: `lighthouse-summary.json`.

## Simple mode (`?mode=simple`)

| Route | Profile | a11y | Perf | LCP | CLS | TBT |
| --- | --- | --- | --- | --- | --- | --- |
| / | mobile | 100 | 100 | 0.9 s | 0 | 0 ms |
| / | desktop | 100 | 100 | 0.3 s | 0.009 | 0 ms |
| /court | mobile | 100 | 100 | 0.9 s | 0.027 | 0 ms |
| /projects | mobile | 100 | 100 | 0.9 s | 0.027 | 0 ms |
| /work | mobile | 100 | 100 | 0.9 s | 0.027 | 0 ms |
| /research | mobile | 100 | 100 | 0.9 s | 0.024 | 0 ms |
| /education | mobile | 100 | 100 | 0.9 s | 0.024 | 0 ms |
| /personal | mobile | 100 | 100 | 0.9 s | 0.014 | 0 ms |
| /press | mobile | 100 | 100 | 0.9 s | 0.014 | 0 ms |
| /projects/data | mobile | 100 | 100 | 0.9 s | 0.027 | 0 ms |
| /work/bci | mobile | 100 | 100 | 0.9 s | 0.027 | 0 ms |
| /research/factor-research | mobile | 100 | 100 | 0.9 s | 0.024 | 0 ms |

All 12 runs: a11y 100 (PASS), LCP <= 2.5 s (PASS), CLS <= 0.1 (PASS).

## Motion mode on `/` (mobile)

Lighthouse cannot complete this run: the target crashes (`TARGET_CRASHED`, then "pageStacks is not iterable"), reproducibly across 4 attempts. Cause below (canvas size runaway). Numbers instead come from Playwright with CDP 4x CPU and 150 ms / 1.6 Mbps throttling, 412x823 @2x:

- LCP 428 ms, CLS 0, FCP 428 ms. PASS.
- JS before the scene chunk: index 7.6 KB gz + pages 20.1 KB gz = about 28 KB transferred. PASS (<= 200 KB).
- Scene chunk starts at 438 ms, 10 ms after first paint (428 ms), and finishes at 2007 ms. PASS (loads after first paint, not blocking).
- Scene chunk is 237 KB gz (873 KB raw) on its own. Before the shot is playable the visitor needs 28 + 237 = about 265 KB gz of JS. FAIL against the 200 KB rule if "before the shot is playable" includes the scene chunk.

## Findings, most impact first

1. BUG (blocks measuring and likely crashes phones): in motion mode the canvas grows without bound. Measured canvas is 664512 x 331129 px; WebGL logs "Desired resource size is greater than max texture size" and "Framebuffer is incomplete" hundreds of times, and Lighthouse's Chrome tab crashes. Cause: no CSS sizes `#hall-stage canvas` (grep finds none in src/ui/*.css), and `renderer.setSize(w, h, false)` in `src/scene/hall.ts` resize() reads `canvasEl.clientWidth`, which follows the drawing buffer size, so each ResizeObserver tick multiplies it by the pixel ratio.
2. Scene chunk 237 KB gz exceeds 200 KB on its own (three + WebGPU/TSL + hall). No manual chunking is configured.
3. Not measurable until 1 is fixed: fps during shot and walk-ins (60 desktop, 30+ phone), assets per room (public/assets size not checked here; no model assets seen in dist-perf, only JS).
4. Lighthouse chunk warning for scene (> 500 KB raw) in the build log.

## Fix list by owner

ui-dev
1. Add `html[data-mode='motion'] #hall-stage canvas { display: block; width: 100%; height: 100%; }` in `src/ui/hall.css`. This alone should stop the runaway.

scene-dev
1. In `src/scene/hall.ts` resize(), size from the stage/parent (`canvas.parentElement.clientWidth/Height` or the ResizeObserver entry contentRect), and call `setSize(w, h, true)` or set `canvas.style.width/height = 100%`, so the canvas size never feeds back. Clamp to `capabilities.maxTextureSize`.
2. Cut the scene chunk under about 170 KB gz: import `three/webgpu` and `three/tsl` by named path only, drop unused nodes/post effects on the low tier (bloom pipeline is loaded for every tier import), lazy-load bloom and anything used only after the shot.
3. Re-measure fps once 1 lands; test-runner should add a frame-time probe on desktop and the 4x CPU profile.

lead
1. Add `build.rolldownOptions.output.codeSplitting` (or `manualChunks`) to split three core from hall-specific code so the shot can start before the whole chunk lands, and a CI size check on the scene chunk gz size.
2. Decide the budget wording: is the 200 KB "before the shot is playable" counting the scene chunk? If yes, items above are required; if the 2D front door is the shot, the 28 KB figure passes.
3. Add a Lighthouse motion-mode check to CI only after the canvas fix, with `--chrome-flags` using GPU-less software GL.

content-dev
1. No failures. Optional: the three simple-mode CLS values of 0.024 to 0.027 on room pages (all under 0.1) come from the header/nav shifting once; reserve the `.meaning` line height if it is easy.
