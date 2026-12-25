# M3-B: Background court load, crossfade through the net, and the reveal timeline

**Owner:** camera-dev (model override: opus for the feel)   **Branch:** feature/m3-b-reveal (cut from feat/portfolio, PR into feat/portfolio)   **Status:** approved (Darian 2026-12-24)
**Lane order:** starts after M3-0 contracts and M3-A merge. It needs `setLightLevel` and `followThrough`.
M3-C has no dependency on this lane.

## Goal
After the make, the camera follows the ball through the net, crossfades from the 2D front door into
the 3D court, and the arena wakes section by section. Both are GSAP timelines with beat labels ending
on `end`, and any input skips to `end`. PRD: Storyboard 1.4 and "If the 3D isn't ready yet...",
Storyboard 2 (about 3 s), Rendering, Tech stack "Animation".

## Covers
- FRs:
  - The motion contract for the intro: FR-10 and FR-11 applied to the `frontdoor` and `reveal` paths.
  - FR-24: the court loads in the background while the visitor aims. Loading is a single readiness
    promise with no percentage, because the PRD has no progress UI.
  - FR-19: if the scene rejects, the intro ends cleanly so the lead can fall back.
  - FR-26: the end frame is the standing visitor pose at centre court.
- Budgets:
  - GSAP and src/paths load in the lazy 3D chunk, never in the entry or front-door chunk.
  - Frame rate: 60 fps desktop and 30+ fps mid-range phone through the whole intro, at every tier.

## Hard rule: camera damping (Darian 2026-12-24)
- The timelines tween a *desired* pose. A per-frame step on `gsap.ticker` eases the real camera toward
  it with frame-rate-independent smoothing (`a = target + (a - target) * exp(-lambda * dt)`), then calls
  `setCameraPose`.
- The camera is never set from jumpy values: no raw input, no unsmoothed noise, no per-frame random shake.
- No `linear`/`none` ease on anything with weight. Use ADR-002 eases: camera `power2.inOut`, impact
  `expo.out`, settle `expo.out`.
- `seek`, `skipToEnd` and `endPose` snap the damper (actual = desired), so captures and end frames are exact.
- Use the camera-systems skill (damping, rig) and the game-feel skill (the drop's weight, light hits).

## Files (camera-dev folders only)
- `src/paths/damp.ts`: pure damping for numbers, `Vec3` and `CameraPose`, plus `lambdaFromHalfLife`. No three import.
- `src/paths/director.ts`: desired-pose object, the ticker step, and snap-on-seek. It is the only
  caller of `setCameraPose`.
- `src/paths/frontdoor.ts`: the follow-through. Labels, in order:
  - `make`
  - `through-net`: drives `frontDoor.followThrough` from 0 to 1.
  - `hold`: loops a short net-sway beat until `deps.scene` resolves.
  - `crossfade`: fades the door layer's opacity from 1 to 0 over the dark 3D court.
  - `drop`: from just under the 3D rim down to eye height 1.6 m.
  - `end`
  Without the hold, it runs for <=1.6 s.
- `src/paths/reveal.ts`: the reveal, 2.6 to 3.4 s in total. Labels, in order:
  - `dark`: every light at 0, apart from a dim work light to tune in notes.
  - `house`: `house:1` to `house:4`, one after another.
  - `jumbotron`: three flicker steps over at least 1 s (Decisions).
  - `rafters`: the spot comes on.
  - `sign-projects`, `sign-work`, `sign-research`, `sign-press`: one at a time.
  - `end`: everything at 1, standing at centre court, every destination visible.
- `src/paths/index.ts`: `createPaths: CreatePaths` implementing `PathApi`, including `playIntro()`
  (`frontdoor` then `reveal`; one skip ends at reveal `end` with every light at 1).
  - `labels(id)` comes from the timelines.
  - `endPose('reveal')` is the court pose. It matches the M2 court end frame within 1 cm and 0.5 deg,
    so "back to court" never jumps.
  - Room ids keep their M2 end frames until M4.
- `src/paths/harness.ts`: `mountPathsHarness({ scene, frontDoor })`. It has buttons per label, a
  play/skip control, `?hold=<ms>` to simulate a slow court, and `?fps=30` to throttle.
- Tests in `tests/paths/`: `damp`, `labels`, `skip`, `hold` (GSAP in node with fake deps).

## Needs the lead (in the M3-0 PR; the rest of M3-0 is in m3-a-shot.md)
```ts
// src/types/paths.ts
export interface PathDeps {
  /** Resolves with the scene once the court is ready; rejects if it fails (FR-19). */
  scene: Promise<Pick<SceneApi, 'setCameraPose' | 'setLightLevel'>>;
  /** The front door is null on routes that never show it. */
  frontDoor: Pick<FrontDoorApi, 'followThrough'> | null;
  doorLayer: HTMLElement | null;
  reducedMotion: boolean;
}
export type CreatePaths = (deps: PathDeps) => PathApi;
// PathApi add:
  /** 'frontdoor' then 'reveal'; resolves at reveal 'end'. skipToEnd() during either ends both. */
  playIntro(): Promise<void>;
// src/types/debug.ts, HallDebug add:
  /** Front-door stills (dev and preview builds only). */
  door(beat: FrontDoorBeat): Promise<void>;
```
Root: a dev-only `paths-harness.html` that imports `/src/scene`, `/src/shot` and `/src/paths/harness.ts`
and passes the first two in. This keeps every lane's imports limited to src/types.

## Must not touch
src/types/, src/main.ts, index.html, package.json, src/scene/, src/shot/, src/ui|state|input|audio/,
src/data/, content/. No text in the canvas, and no listeners on window: the lead wires input to `skipToEnd`.

## Acceptance checks
1. [ ] typecheck and test pass, with counts reported. The tests cover:
       - Damping: 1 s at 30 fps and at 144 fps end within 1 mm and 0.1 deg of each other.
       - Labels: the order is exactly as listed, with `end` last.
       - Duration: the reveal is 2.6 to 3.4 s, and the follow-through without the hold is <=1.6 s.
       - Skip: `skipToEnd` at every label of both paths lands exactly on `endPose('reveal')` with every light at 1.
       - Hold: `hold` waits for the scene promise. If the promise rejects, `playIntro` settles within
         one frame, with no unhandled rejection.
2. [ ] grep: no `ease: 'none'` or `linear` in src/paths, and `setCameraPose` is called only in `director.ts`.
3. [ ] Seek is deterministic: `seek(id, label)` twice gives identical poses and light levels.
4. [ ] Jumbotron flicker: <=3 flashes in any 1 s at every size and lasts at least 1 s. Under
       `reducedMotion` there is no flicker (a single fade).
5. [ ] Harness, at the high and low tiers with `?fps=30`:
       - no frame over 50 ms during the intro;
       - 0 console errors and 0 three.js deprecation warnings, on both WebGPU and `?forceWebGL=1`.
6. [ ] Visual: the beats to capture, through `__hall.seek(label, path)` after the wire, or the harness before it:
       - `frontdoor`: `make`, `through-net`, `hold`, `crossfade`, `drop`, `end`.
       - `reveal`: `dark`, `house`, `jumbotron`, `rafters`, `sign-projects`, `sign-work`,
         `sign-research`, `sign-press`, `end`.
       Captured at 1280x800 and 390x844 as contact sheets in artifacts/m3-b-reveal/. The reviewer
       confirms: the court reads at `end`, there is no green, and the crossfade never shows a flat black frame.

## Out of scope
Walk-ins and `_template.ts` (M4). Room timelines. Input listeners. Sound. Look rounds beyond the
starting values. Grain and vignette. Any change to src/scene: request it from the lead instead.

## After all three merge: lead wire step 2 (feature/m3-wire-2)
- `main.ts` starts `loadScene()` once the front door's first frame is drawn. It loads `./paths` in the
  same lazy chunk as the scene and passes `scene` as the init promise.
- On `reveal` it runs `playIntro()`, then sends `TIMELINE_END`. M3-C's `onAnyInput` calls
  `skipToEnd()`. The front door is disposed after the crossfade.
- The immediate `TIMELINE_END` for `reveal` is removed. `__hall.labels` and `seek` cover both paths,
  and `__hall.door` is wired.

test-runner then runs these checks:
- Full captures for both paths and all door beats.
- A slow-network run (throttled 3G): the make holds on `hold` and then continues.
- Skip at every beat.
- Scene failure during the front door: the make falls back to simple mode with the FR-19 note and does not hang.
- Code split rerun.

## Decisions (Darian 2026-12-24)
- Jumbotron flicker: stretch to at least 1 s (<=3 flashes per second at any size). This overrides
  ADR-002's 240 ms. Revisit in look rounds.
- Intro length: about 4.6 s from the make to `end` with no hold (follow-through <=1.6 s, reveal about
  3 s) is accepted. Tune in look rounds.
