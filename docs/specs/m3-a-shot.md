# M3-A: Shot outcome and the 2D front door (plus reveal light levels and the paused-resize fix)

**Owner:** scene-dev   **Branch:** feature/m3-a-shot (cut from feat/portfolio, PR into feat/portfolio)   **Status:** approved (Darian 2026-12-24)
**Lane order:** starts after the lead's M3-0 contract PR merges. Runs in parallel with M3-C. M3-B starts after this lane merges.

## Goal
Build the game-winner front door as a lightweight 2D canvas (arc, hoop, net, ball) whose outcome is a
pure function. One make unlocks the hall and emits `shot:made`. PRD: Storyboard 1, FR-2 to FR-4,
Rendering ("separate 2D canvas module with no Three.js"), Testing ("unit tests for ... shot outcome").

## Covers
- FRs: FR-2 (dotted arc while aiming), FR-3 (outcome decided at release from angle and power, then
  animated on a ballistic arc, no physics engine), FR-4 (window widens after two misses; canvas half of
  the hint after five), FR-25 (`shot:taken`, `shot:landed`, `shot:made`). Consumes FR-1 gestures from
  M3-C. Keeps FR-27 possible: outcome, arc and drawing are separate modules that shoot-around can reuse later.
- Budgets: JS before the shot is playable. src/shot is in the front-door chunk, so it imports no
  `three`, no `gsap` and nothing from src/scene. Lane budget: src/shot <=15 KB gz. Frame rate: renders
  on demand (no rAF loop while idle). Assets: 0 bytes (drawn with Canvas 2D).

## Files (scene-dev folders only)
- `src/shot/outcome.ts`: `decideShot: DecideShot`. Pure and deterministic, with no randomness, DOM or
  time. Angle and power are clamped. `misses >= 2` widens the make window. Widening never turns a make
  into a miss. The tuning constants sit in one exported `SHOT_TUNING` object. The window around a
  good release (roughly upward, with sensible power) is wide, so a release that looks good almost always
  scores (Decisions, (c)).
- `src/shot/arc.ts`: pure ballistic trajectory (constant gravity) from gesture plus outcome to points
  over time, in canvas-independent units. Makes pass through the rim centre. Rim-ins touch the rim first.
  Misses visibly miss, then the ball comes back. Also the dotted preview arc for FR-2.
- `src/shot/draw.ts`: Canvas 2D drawing of the straight-on view: ball at the bottom, hoop and backboard
  at the top, net, dotted arc, and a faint ghost arc for the `hint` beat. Colours are ADR-002 tokens
  read once from computed CSS (`--orange` ball, `--black` base, court blue). No new hex values, no
  green, and no text in the canvas. The ghost arc is creative but subtle (Decisions).
- `src/shot/feel.ts`: game feel. Use the game-feel skill for the net snap, the rim-hit shake and the
  swish flash. Shake is <=6 px and decays within 200 ms. The flash is <=3 per second (WCAG 2.3.1) and
  small in area. `reducedMotion: true` turns off shake and flash. The net and rim use springs, never
  linear tweens.
- `src/shot/frontdoor.ts`: `createFrontDoor: CreateFrontDoor` implementing `FrontDoorApi` (M3-0):
  - The DPR is capped at 2. `resize()` redraws at once. It ignores `release` while a ball is in the air or after the make.
  - Events, per release: `shot:taken` once at release, then `shot:landed` once when the ball reaches the rim or the net.
  - On a make: `shot:made { tries }` once, on the frame the ball drops through the net.
  - `followThrough(p)` draws the zoom toward and through the net for p from 0 to 1, as a pure function of p,
    so M3-B's timeline can seek it. `stage(beat)` draws a deterministic still for each `FrontDoorBeat`.
- `src/shot/index.ts`: exports `createFrontDoor` and `decideShot`. The lead imports it only through
  `import()`. `src/shot/harness.ts` is a dev harness with a console bus and keyboard stand-ins for
  gestures. `?beat=<FrontDoorBeat>` draws that still.
- `src/scene/hall.ts` (M2 carry-forward): when paused, a resize (ResizeObserver) draws one frame, so an
  open exhibit plus a phone rotation never shows black. Implement `setLightLevel` (M3-0) too. All
  lights default to 1 after `init`, so deep links, skips and M2 behaviour stay lit.
- `src/scene/arena.ts`: tags the reveal lights. `house:1` to `house:4` are the arena sections,
  `jumbotron`, `rafters`, and the four tunnel signs (their emissive is scaled by level). A level change
  updates uniforms only; it never rebuilds a material.
- Tests in `tests/scene/`: `shot-outcome`, `shot-arc`, `frontdoor-events` (canvas context mocked),
  `reveal-lights` (the pure mapping).

## Needs the lead (M3-0 contract PR, before any M3 lane starts; full TypeScript for all lanes)
```ts
// src/types/shot.ts (new, export from index.ts)
export interface ShotGesture {
  /** Radians from straight up the screen; negative = left. */
  angle: number;
  /** 0..1. Pointer: release speed over the viewport's short side. Keyboard: hold time. */
  power: number;
  source: 'pointer' | 'keyboard';
}
export type ShotResult = 'swish' | 'rim-in' | 'miss';
export interface ShotOutcome { result: ShotResult; /** true when the widened window made it */ assisted: boolean }
export type DecideShot = (g: Pick<ShotGesture, 'angle' | 'power'>, misses: number) => ShotOutcome;
export interface ShotInputApi {              // M3-C implements
  onAim(fn: (g: ShotGesture) => void): () => void;     // drives the dotted arc (FR-2)
  onRelease(fn: (g: ShotGesture) => void): () => void;
  onCancel(fn: () => void): () => void;                // too short, pointercancel, Escape
  setEnabled(enabled: boolean): void;
  dispose(): void;
}
// src/types/frontdoor.ts (replaces FrontDoorApi; onMade moves to the bus)
export type FrontDoorBeat = 'idle' | 'aim' | 'flight' | 'rim' | 'swish' | 'miss' | 'hint';
export interface FrontDoorDeps { bus: Pick<EventBus, 'emit'>; reducedMotion: boolean }
export type CreateFrontDoor = (deps: FrontDoorDeps) => FrontDoorApi;
export interface FrontDoorApi {
  mount(canvas: HTMLCanvasElement): void;
  aim(g: ShotGesture | null): void;          // null clears the arc
  release(g: ShotGesture): void;             // decides at once (FR-3), then animates
  followThrough(progress: number): void;     // 0..1, driven by the 'frontdoor' path (M3-B)
  resize(): void;
  stage(beat: FrontDoorBeat): void;          // dev stills for window.__hall.door
  dispose(): void;
}
// src/types/events.ts: add to HallEvents ('shot:made' stays { tries: number })
'shot:taken': { result: ShotResult; tries: number; misses: number; source: ShotGesture['source'] };
'shot:landed': { result: ShotResult };       // rim or net contact frame, for sound sync
// src/types/scene.ts
export type RevealLight = 'house:1' | 'house:2' | 'house:3' | 'house:4' | 'jumbotron' | 'rafters'
  | 'sign:projects' | 'sign:work' | 'sign:research' | 'sign:press';
// SceneApi add: /** 0 dark .. 1 lit; every light is 1 after init. */ setLightLevel(light: RevealLight, level: number): void;
// src/types/paths.ts and debug.ts: see m3-b-reveal.md (PathDeps, CreatePaths, playIntro, HallDebug.door).
```
Root: a dev-only `shot-harness.html` loading `/src/shot/harness.ts`. It is not a build input.

## Must not touch
src/types/, src/main.ts, index.html, package.json, src/paths/, src/ui|state|input|audio/, src/data/,
content/, scripts/. No `three` or `gsap` in src/shot, and no `window.__hall`. No HTML text: the hint copy and live announcements belong to M3-C.

## Acceptance checks
1. [ ] typecheck and test pass, with counts reported. The tests cover:
       - Outcome: a centred gesture swishes; the window edges give rim-in; outside the window misses.
       - Widening: a gesture that misses at `misses=0` makes at `misses=2`, and widening never turns a make into a miss.
       - Determinism: the same input always gives the same output.
       - Arc: it is ballistic (constant second difference), makes cross the rim centre, and misses never do.
2. [ ] A seeded sample of human-like gestures (angle and power with noise) prints the make rate on the
       1st, 2nd and 3rd try in the test output. It is about 75% on the first try and at least 95%
       within three. A unit test asserts both.
3. [ ] Imports (grep): src/shot imports only src/types and its own files. No `three` and no `gsap`.
       The report gives src/shot's gz size (<=15 KB).
4. [ ] Events: one release gives exactly one `shot:taken` and one `shot:landed`. A make gives exactly
       one `shot:made` with the correct `tries`. Releases in flight or after the make emit nothing.
5. [ ] Idle: after the idle frame, there are 0 rAF callbacks over 2 s. `resize()` redraws at 390x844 and 844x390.
6. [ ] Feel: shake is <=6 px and decays within 200 ms. There are <=3 flashes in any 1 s.
       `reducedMotion: true` gives no shake and no flash. There are no linear tweens (grep `'none'|linear` in src/shot).
7. [ ] Paused resize: in the scene harness, `setPaused(true)` and then a rotation from 390x844 to
       844x390 leaves a court frame on the canvas, not black (pixel sample).
8. [ ] Light levels: after `init` every light is 1, and the M2 end frames look unchanged. With all at
       0 the arena is dark. Each `RevealLight` lights only its own part. A full 0-to-1 sweep shows no frame over 50 ms.
9. [ ] Visual (harness, headless): front-door stills `idle`, `aim`, `flight`, `rim`, `swish`, `miss`,
       `hint`, and `followThrough` at 0, 0.5 and 1, at 1280x800 and 390x844. Also the scene harness
       court with all lights at 0, with `house:*` only, and with all at 1. The reviewer confirms there
       is no canvas text and no green.

## Out of scope
Input handling, HTML hint copy, sound, skip and mute (M3-C). The crossfade, the reveal timeline and
GSAP (M3-B). Shoot-around (M5). Grain and vignette node (later carry-forward). Look tuning beyond tokens.

## After A and C merge: lead wire step 1 (feature/m3-wire-1)
In `src/main.ts`, `/` in motion mode does the following:
- `import('./shot')` on a full-viewport `#front-door` canvas above `#hall-stage`.
- Bridges `ShotInputApi` to `aim`/`release`/`aim(null)`, and forwards `shot:made` to `SHOT_MADE`.
- The reveal still ends at once, as in M2.

test-runner then does the following:
- Code split: the gz total of the entry, the front-door chunk and their modulepreloads is <=200 KB,
  with no `WebGPURenderer` in any of them.
- Captures through `__hall.door(beat)` at both sizes.
- Bot playtest (spec in m3-c-input-audio.md).

## Decisions (Darian 2026-12-24)
- (c) Simpler and more forgiving: a release that looks good should almost always score. Use a wide
  forgiveness window around a good release, keep the outcome deterministic, and cover it with unit
  tests. Bot targets: about 75% make on the first try and at least 95% within three tries.
- After five misses: the canvas draws a ghost arc as well as M3-C's HTML hint. Make it creative but subtle.
