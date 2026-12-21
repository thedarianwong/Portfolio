# M2-A: Arena and rooms in primitives, quality tiers, end-frame rig, picking

**Owner:** scene-dev   **Branch:** feature/m2-a-scene (cut from feat/portfolio, PR into feat/portfolio)   **Status:** approved
**Merge order:** third (C, then B, then A). Builds against src/types only; data comes in as `SceneDeps`.

## Goal
Implement `SceneApi` behind one dynamic-import entry: the court hub and four room sets in primitives,
quality tiers, a camera rig that jumps to static end frames, and picking that emits `scene:picked`.
PRD: Experience map, Storyboard 3 to 7 (end frames only), Rendering, FR-19, FR-22, FR-24, FR-26;
ADR-001; ADR-002 "3D art direction".

## Covers
- FRs: FR-22 (tier chosen at load, `?quality=` overrides), FR-24 (sets build on the first
  `attachRoom`, then stay cached), FR-19 (`init` rejects when neither WebGPU nor WebGL2 works), FR-26
  (standing visitor camera, eye height 1.6 m), FR-25 (`scene:picked`, `quality:changed`). Supports FR-7
  (end frames for deep links) and FR-9 (a 3D jumbotron block, scene art only).
- Budgets: JS before the shot (all 3D code stays out of the entry graph). Assets per room
  (primitives, 0 bytes of files). Frame rate (at low tier, <=60 draw calls and <=100k triangles per place).

## Files (scene-dev folders only)
- `src/scene/index.ts`: exports `createScene: CreateScene` and `chooseTier`. It is the only module the
  lead loads, and only through `import()`. No other file in src/ imports src/scene.
- `src/scene/renderer.ts`: ports spike lane A's setup: WebGPURenderer with the automatic WebGL2
  fallback, `?forceWebGL=1`, AgX, sRGB output, and resize handling. When neither backend starts, `init`
  rejects with an `Error` named `HallUnsupportedError`.
- `src/scene/quality.ts`: `chooseTier(signals, search)` is pure and has no three import. Its signals
  are hardwareConcurrency, deviceMemory, devicePixelRatio, a coarse pointer and the screen's short side.
  `TIER_SETTINGS` are starting values, to be tuned in M6:
  - low: DPR <=1.5, no shadow maps, no bloom.
  - medium: DPR <=1.75, one 1024 shadow map, no bloom.
  - high: DPR <=2, one 2048 shadow-casting spot, bloom on emissives only.
- `src/scene/rig.ts`: `END_FRAMES: Record<PlaceId, CameraPose>`. `setCameraPose` jumps with no tween.
  Eye height is 1.6 m everywhere. `education` looks up at the rafters from the court.
- `src/scene/layout.ts`: pure slot layout from exhibits, with no three import:
  - one jersey per `education` exhibit
  - one locker per `work` exhibit, by `wall`
  - one tape per `research` exhibit
  - three frames
- `src/scene/picking.ts`: raycasts meshes that carry `userData.pick: PickTarget`. A tap on the canvas
  (pointerup within 8 px and 400 ms of pointerdown) emits `scene:picked` once when it hits a target.
  Hovering a target sets the cursor to pointer. `pick()` itself never emits.
- `src/scene/arena.ts` builds the court:
  - Floor 28x15 m, court lines, two hoops.
  - Tunnels placed as in the PRD Experience map: Press north, Walk of Fame west, Locker east, Film
    south. Each has an emissive sign block in its room's `field` colour and picks `room`.
  - Rafter jerseys pick `jersey` with the exhibit id.
  - A centre-court ball picks `room` `personal`.
  - A jumbotron block with no text and no pick.
- `src/scene/rooms/projects.ts`, `work.ts`, `research.ts`, `press.ts`:
  - projects: a carpet hall with three frames that pick `category`.
  - work: two locker walls that pick `exhibit`.
  - research: a tape shelf that picks `exhibit`.
  - press: podium and backdrop, no picks.
  `education` and `personal` are court regions, so `attachRoom` resolves for them without building anything.
- Lights and fog come from `deps.palettes[place]`: key light, rim light, and fog density on `#000000`.
  There are no room hex values in src/scene.
- `src/scene/harness.ts`, `tests/scene/fixtures.ts`: a dev-only harness with fixture exhibits and a
  console bus. `?place=<PlaceId>` jumps to that end frame. `?stats=1` shows an HTML overlay with the
  backend, draw calls, triangles, fps and sets built.
- Tests in `tests/scene/`: `quality`, `rig`, `layout`, `picking` (pure parts only).

## Contract changes for the lead (land in the M2-0 PR)
```ts
// scene.ts
import type { Exhibit, RoomId } from './exhibit';
import type { EventBus } from './events';
import type { Palettes } from './palette';
export type PlaceId = RoomId | 'court';
export interface SceneDeps {
  bus: Pick<EventBus, 'emit'>; // emits 'scene:picked' and 'quality:changed'
  exhibits: readonly Exhibit[]; // which jerseys, lockers and tapes to build
  palettes: Palettes;           // lights and fog per place
}
export type CreateScene = (deps: SceneDeps) => SceneApi;
// add to SceneApi:
  /** Standing visitor pose for a place. M2 end frames; PathApi.endPose takes over from M4. */
  endFrame(place: PlaceId): CameraPose;
// state.ts: PickTarget gets two new kinds
export type PickTarget =
  | { kind: 'room'; room: RoomId }
  | { kind: 'category'; category: Category } // Walk of Fame frames
  | { kind: 'exhibit'; id: string }          // lockers, tapes
  | { kind: 'jersey' | 'spot'; id: string };
```
Root: a dev-only `scene-harness.html` that loads `/src/scene/harness.ts`. Vite serves it in dev; it is
not a build input.

## Must not touch
src/types/, src/main.ts, index.html, package.json, src/ui|state|input|audio/, src/data/, content/,
scripts/, src/paths/, src/shot/. No GSAP, no `window.__hall`, no text in the canvas.

## Acceptance checks
1. [ ] typecheck and test pass. Tests cover these cases:
       - every `chooseTier` band, `?quality=high|medium|low` overriding it, and junk values ignored;
       - every `PlaceId` has a pose with position not equal to target and fov between 30 and 75 (FR-26, FR-7);
       - layout counts match the fixtures for each room and wall;
       - picking maps `userData` to `PickTarget` and ignores drags.
2. [ ] Code split (test-runner): neither dist/index.html's entry script nor its modulepreload files
       contain three.js (grep `WebGPURenderer`). The report gives the 3D chunk's gz size.
3. [ ] FR-24: in the harness, the stats overlay shows only the court built after `init`. Calling
       `attachRoom('projects')` twice builds it once.
4. [ ] FR-22: `?quality=low` gives DPR <=1.5, no shadow maps and no bloom. `setQuality` applies live
       and emits `quality:changed` once.
5. [ ] FR-19: with `navigator.gpu` removed and webgl2 `getContext` returning null (init script), `init`
       rejects with `HallUnsupportedError` and there are no uncaught errors.
6. [ ] Picking: in the harness, each tunnel sign, jersey, frame, locker and tape logs exactly one
       `scene:picked` with the right target. Drags and empty space log nothing.
7. [ ] At low tier, every place has <=60 draw calls and <=100k triangles. Every place shows zero
       console errors and zero three.js deprecation warnings, on both WebGPU and `?forceWebGL=1`.
8. [ ] Visual: no beat labels (no timelines in M2). Contact sheet of all seven end frames (court,
       projects, work, research, education, personal, press) at 1280x800 and 390x844, high and low
       tier, headless, from the harness. The reviewer confirms: no text in the canvas, no green hues,
       and each end frame reads as its PRD storyboard end frame.

## Out of scope
Walk-ins, GSAP and camera tweens, src/shot and the front door, the reveal, GLB/KTX2 and hero assets,
text on signs, shoot-around, look tuning (later look rounds), the lil-gui panel (FR-23).

## After the merge
The lead wires this lane in `src/main.ts` (see m2-b-ui.md, "After the merges"):
- Motion mode only: `import('./scene')`, then `createScene({ bus, exhibits, palettes })`, then
  `init(canvas, chooseTier(...))`.
- On each state: `attachRoom`, then `setCameraPose(endFrame(place))`.
- Opening an exhibit pauses the scene with `setPaused(true)`.
- `__hall.seek('end')` jumps to the end frame, then calls `renderNow()`.

## Decisions (Darian 2026-12-20)
- No open questions for this lane. The jumbotron label decision ("Shoot-around") does not affect the
  3D jumbotron block, which carries no text.
