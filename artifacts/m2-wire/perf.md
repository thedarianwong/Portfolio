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

## Motion mode (round 2)

Build at 7e1e000 plus later commits, `HALL_OUT_DIR=dist-perf`, `vite preview` over HTTPS (self-signed) on port 4561. Lighthouse 13.9.1, headless Chrome with SwiftShader GL, no `?mode` param, motion mode, perf and a11y categories. Mobile = Lighthouse default (simulated 4x CPU, slow 4G); desktop = desktop preset. The earlier TARGET_CRASHED is gone: all 4 runs completed, no runtime errors.

| URL | Profile | Perf | A11y | FCP | LCP | CLS | TBT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| / | desktop | 66 | 100 | 0.28 s | 0.28 s | 0 | 1957 ms |
| / | mobile | 69 | 100 | 0.93 s | 0.93 s | 0 | 4328 ms |
| /work | desktop | 66 | 100 | 0.25 s | 0.25 s | 0 | 1847 ms |
| /work | mobile | 76 | 100 | 0.93 s | 0.93 s | 0 | 1203 ms |

Budgets: LCP <= 2.5 s PASS, CLS <= 0.1 PASS, a11y 100 PASS (motion mode, all 4). Performance scores (66-76) are dragged down only by TBT, which comes from evaluating and initialising the 873 KB raw scene chunk on the main thread (software GL here, so TBT is inflated versus a real GPU). No budget covers TBT or the perf score.

JS bytes before the scene chunk (transfer): index 7.8 KB gz + pages 20.1 KB gz = 27.8 KB. PASS (<= 200 KB). Scene chunk: 235.6 KB transferred (237 KB gz), counted separately per ADR-001. Combined 263 KB gz, which would exceed 200 KB if the shot-ready definition includes the scene.

### Scene chunk timing and stability (Playwright, CDP 4x CPU, 150 ms latency, 1.6 Mbps, 412x823 @2x; desktop 1280x800 unthrottled)

| URL | Profile | FCP | Scene request start | Scene done | Canvas buffer / CSS size |
| --- | --- | --- | --- | --- | --- |
| / | desktop | 432 ms | 74 ms | 94 ms | 1280x800 / 1280x800 |
| / | mobile | 1656 ms | 427 ms | 1852 ms | 824x1646 / 412x823 |
| /work | desktop | 360 ms | 39 ms | 57 ms | 1280x800 / 1280x800 |
| /work | mobile | 2088 ms | 443 ms | 1867 ms | 824x1646 / 412x823 |

- Canvas is fixed: sized to the stage, matches viewport times DPR, no runaway growth, no horizontal scroll (scrollWidth equals viewport width). No page crash in any run. Console: only "No available adapters" and "WebGPURenderer: WebGPU is not available, running under WebGL2 backend" (expected headless fallback).
- CAVEAT, task check 3 FAILS as worded: the scene chunk is requested BEFORE first paint, not after it. Request starts 74 ms (desktop) and about 430 to 445 ms (phone) in, versus FCP at 360-432 ms desktop and 1.66-2.09 s phone. It starts right after index.js and pages.js execute, in parallel with them, so it is not render blocking, but on the phone profile the 237 KB download (about 1.4 s at 1.6 Mbps) overlaps first paint and shares bandwidth with it.
- Round-1 Playwright had FCP 428 ms on the phone profile; round 2 shows 1.66 to 2.09 s. LCP stays inside budget in Lighthouse (0.93 s simulated), but real throttled FCP on /work is 2.09 s, close to the 2.5 s limit, so the scene download contending with first paint is the top risk.
- fps during the shot and walk-ins was not measured here (no GPU in headless mode).

### Fix list by owner (most impact first)

lead
1. In `src/main.ts` loadScene(): defer the `import('./scene')` until after first paint and idle, e.g. after `requestAnimationFrame` twice then `requestIdleCallback` (or on the `load` event plus the first aim input). Expected: phone FCP back to about 430 ms and the TBT spike moves off the load window.
2. Add a CI check on the scene chunk gz size and a size ceiling (currently 237 KB); decide whether the 200 KB budget counts it.

scene-dev
1. Cut scene chunk under about 170 KB gz and split three core from hall code (lazy-load bloom and post effects, import `three/webgpu` and `three/tsl` by named path); also lowers TBT (1.2 to 4.3 s on mobile, 1.8 to 2.0 s desktop).
2. Split scene init into small tasks (yield between room build, shader compile, first render) so the main thread stays unblocked.

ui-dev, camera-dev, content-dev
- No failures.
