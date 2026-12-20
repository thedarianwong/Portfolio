# M1-4: Renderer spike (two parallel lanes) and ADR-001

**Owner:** scene-dev (two runs)   **Status:** draft
**Branches:** lane A `feature/m1-4-spike-webgpu`, lane B `feature/m1-4-spike-webgl`, both cut from feat/portfolio

## Goal
Build the same test scene with WebGPURenderer + TSL (lane A) and with WebGLRenderer (lane B),
measure bundle size and frame rate, and record the choice in ADR-001.
PRD: Tech stack (3D row), Rendering, NFR Frame rate and Renderer fallback, Open question 4.

## Covers
- FRs: informs FR-19 (fallback) and FR-22 (quality). NFRs: Frame rate, Renderer fallback, Browsers.
- Budgets measured: gzipped JS of the 3D chunk, frame rate, assets (GLB at most 1.5 MB).

## Test scene (identical in both lanes)
- Floor plane 28 x 15 m. Court lines as thin planes: center line, center circle, two keys.
- Two hoops: pole cylinder, backboard box 1.8 x 1.05 m, rim torus at 3.05 m.
- Hemisphere light, plus one directional light with a 2048 shadow map. Hoops and GLB cast shadows.
- One GLB at center court, about 1 m tall. Same file in both lanes (same SHA-256).
- One post effect, bloom, with the same strength, radius and threshold in both lanes. Lane A uses the
  pinned version's TSL post-processing; lane B uses EffectComposer + UnrealBloomPass from three/addons.
- Camera: fov 50, 20 s looping orbit (radius 18 m, height 6 m). `?freeze=<s>` stops it at s seconds.
- Pixel ratio min(devicePixelRatio, 2), full viewport, resize-aware, sRGB output, ACES tone mapping.
- HTML overlay (not canvas text): active backend, median fps and 5th-percentile fps over the last
  orbit, and ms from navigation start to first frame. Lane A also honours `?forceWebGL=1`.

## Files (scene-dev folders only, per lane)
- `src/scene/spike/main.ts`, `scene.ts`, `stats.ts`: lane code. Not imported by src/main.ts.
- `public/assets/spike/test.glb` and `public/assets/spike/LICENSE.txt` (CC0 source and URL).
- `tests/scene/spike-stats.test.ts`: unit test for the median and 5th-percentile maths.
- Lane A imports only `three/webgpu`, `three/tsl` and WebGPU-compatible addons; no WebGLRenderer.
  Lane B imports only `three` and `three/addons`; no `three/webgpu`. No GSAP. No deprecated APIs.

## Needs the lead
- Before each lane starts: add the same `spike.html` (root, loads `/src/scene/spike/main.ts`) and
  the matching `vite.config.ts` multi-page input on both lane branches.
- Any devDependency a lane needs, such as gltf-transform for meshopt.
- No pushing or hosting. Darian checks out each lane locally and runs `npm run preview -- --host`
  (HTTPS from M1-1) on the phone over the same Wi-Fi. Lane A's WebGPU works because the page is served over HTTPS.

## Each lane must not touch
- The other lane's branch, src/types/, package.json, src/main.ts, or anything outside
  src/scene/spike/, public/assets/spike/ and tests/scene/.

## Measurements (test-runner writes artifacts/m1-4-spike-<webgpu|webgl>/report.md)
1. Gzipped JS loaded by spike.html: total, and the three.js share.
2. Desktop Chrome 1280x800, headed with a GPU: median and 5th-percentile fps, first-frame ms.
   If no GPU is available, mark it "could not test".
3. Lane A again with `?forceWebGL=1`, the path for browsers without WebGPU.
4. Phone: the same overlay numbers, read by Darian from each lane's local HTTPS LAN preview and added to the report.
5. Console errors and three.js deprecation warnings (count).

## Acceptance checks
- [ ] Both lanes: typecheck, test and build pass. spike.html renders with zero console errors and zero deprecation warnings.
- [ ] Screenshots at `?freeze=3`, 1280x800 and 390x844, both lanes on one contact sheet. The
      reviewer confirms the same scene: floor, lines, two hoops, GLB, visible bloom. (No beat labels: no timeline.)
- [ ] Lane A overlay reads WebGPU on desktop Chrome, and WebGL2 with `?forceWebGL=1`.
- [ ] Each report has measurements 1 to 5, or "could not test" with a reason.
- [ ] GLB hashes match across lanes. The GLB is at most 1.5 MB and has a CC0 licence file.
- [ ] A grep confirms each lane's import rules.
- [ ] Then spec-writer drafts `docs/decisions/ADR-001-renderer.md` (status proposed) from both
      reports, with the options table filled with measured numbers. Darian accepts it.

## Proposed decision rule (for Darian to confirm)
Keep WebGPURenderer + TSL (the CLAUDE.md default) unless, on the phone, lane A (or its forced-WebGL
path) misses a steady 30 fps while lane B holds it, or lane A's 3D chunk is so much larger that the
court loads noticeably later.

## Out of scope
- SceneApi, quality tiers, rooms, picking, GSAP, the front door, KTX2 textures.
- Merging spike code into feat/portfolio. The winning setup is ported in M2.

## Dependencies
- M1-1 merged (three pinned, Vite, Playwright). Independent of M1-2 and M1-3, so it can run alongside them.
- Phone numbers need Darian to run each lane's local HTTPS preview, which M1-1 provides.

## Open questions for Darian
- GLB: OK to use one CC0 model (for example from Poly Haven), or would you rather it be primitives only?
- Which phone(s) and browser(s) count as the mid-range test device?
- Spike branches: close them unmerged after the ADR (proposed), or merge the winner?
- Is the decision rule above acceptable?
