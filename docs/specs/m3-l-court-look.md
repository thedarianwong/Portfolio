# M3-L: Court look round (key light, beams, ribbons, reflections, shadow, grain and vignette, floor, crowd v1, reveal end frame)

**Owner:** scene-dev (lane S) and camera-dev (lane C)   **Branch:** feature/m3-l-scene and feature/m3-l-camera (cut from feat/portfolio, PRs into feat/portfolio)   **Status:** approved (Darian 2026-12-24), including crowd v1 (ADR-003 accepted 2026-12-24). Lighting additions (beams, lamp clusters, ribbons, floor reflections) approved by Darian 2026-12-25. Their numbers are starting values.
**Lane order:** starts at the M3 gate on the merged build, after M3-B and wire step 2 merge. It runs next to the type look pass. Lanes S and C run in parallel in their own worktrees. The lead's `'crowd'` contract change lands first.

## Goal
Make the court a clean, beautiful arena that wakes from dark into a lit, filled house, at every reveal level and at the end frame, then tune it with Darian in notes. PRD: Storyboard 2 (the reveal), Storyboard 3 (the court), Rendering ("tiers change ... post-processing"). Direction: ADR-002, amended by ADR-003 "Dark to crowd". It pulls two M4 carry-forwards forward for the court only (PROGRESS "Next" 5).

**Mood reference (light only, not an arena to copy):** a dark bowl under a black roof. Cool, hazy shafts fall from lamp clusters on the roof trusses and fade out before the floor. Two thin blue-white LED bands trace the curve of the stands. The honey floor is glossy, with soft, broken streaks of the lamps in it. The warm floor against the cool light carries the picture. The result is stylised (ADR-002), not photographic.

## Covers
- FRs: FR-22 (tier gating), FR-26 (end frame = standing visitor pose), FR-10/FR-11 (the reveal contract must still hold), FR-19 (unchanged fallback).
- Budgets: court assets <=1.5 MB, 60 fps desktop / 30+ fps mid-range phone, 3D chunk size, Lighthouse a11y 100 in simple mode (must not change).

## Lane S: scene-dev (src/scene/, src/shot/ only if lane C asks, tests/scene/)
- **`src/scene/arena.ts`: lights.** The court has **one key light** (ADR-002 `#EAF0FF` cool LED spot) and one rim (`#1E63C7`). Everything else falls to shadow. Ambient is very low (starting value <=0.1). Only the key casts shadows. Beams, lamps, ribbons and streaks are emissive, additive or shader effects: no new `THREE.Light`, no light maps, 0 asset bytes. Their hues stay between 200 and 230 degrees, never teal.
- **Lamp clusters and trusses.** Four banks, one per house section (`house:1` NW, `2` NE, `3` SE, `4` SW). Dark trusses carry emissive lamp clusters, and every beam starts at a cluster. Banks 3 and 4 hang just south of the centre line, so they reach the 1280x800 end frame.
- **Beams.** Instanced, open, single-sided additive cones (ADR-002), with depth test on, depth write off and soft edges.
  - Each beam fades to 0 by 3 m above the floor and aims at the stands or court edges, so it never cuts the floor hard or crosses the camera.
  - One beam's peak is <=0.25 before tone mapping, so beams don't trip the bloom threshold or wash out the signs, jerseys and jumbotron.
  - Haze is a slow brightness drift of <=10%, on high and medium only. It is a cheap hash or sine, not a noise library. It follows the crowd sway's rules: off under `reducedMotion`, and fixed when seeking or paused.
- **Ribbons.** Two continuous thin bands (<=0.3 m tall) around the stands: one at the top of the lower bowl, one at the front of the upper stands. Steady blue-white, with no text, scrolling or animation.
- **Floor reflections.** Soft streaks of the lamp clusters, computed in the floor shader and stretched toward the viewer. They read stronger than the key highlight. No mirror pass, second scene render or screen-space reflections.
- **How they follow the levels** (no new level):
  - A bank's lamps, beams and streaks follow its own `house:n`, not their position on the court. They are fully off at the 0.1 work light: `(level - 0.1) / 0.9`, clamped.
  - Ribbons follow the lowest house level: `smoothstep(0.9, 1, min(house:1..4))`, so they switch on after the last bank.
- **Caps per tier** (starting values):

  | | high | medium | low |
  | --- | --- | --- | --- |
  | Beams (= lamp clusters) | 12 | 8 | 4, one per bank |
  | Lamps per cluster | 8 | 6 | 4 |
  | Clusters reflected in the floor | 12 | 8 | 4 |
  | Haze drift | on | on | off |
  | Beam overdraw: summed on-screen beam area / viewport area | <=1.5 | <=0.8 | <=0.35 |
  | Triangles, all four effects | <=6k | <=4k | <=2k |

  Draw calls on every tier: <=4 for these effects (trusses, lamps, beams, ribbons), plus 2 for the crowd. The whole court on low stays within ADR-002's 60 draw calls and 100k triangles. If a phone misses 30 fps, cut low beams first (4, 2, 0), then reflected clusters.
- **Floor.** Procedural TSL planks in warm honey maple (start from ADR-002 `#C68A4E`, roughness 0.35, warmed toward honey; tuned in notes). The gloss picks up the key. **Plain line markings:** sidelines, baselines, half-court line, centre circle, keys, free-throw lines and circles, three-point arcs. Painted keys come later, only as a note. The centre-circle mark stays blank until Darian supplies one. No logos, names, text or texture files. No hues from 70 to 190 degrees.
- **Crowd v1** (ADR-003, Decisions 8-10). Stylised stands in the arena bowl:
  - dark silhouettes in the lower bowl, lit by the house lights;
  - small phone-light points in the upper stands;
  - one instanced silhouette mesh plus one points or instanced draw;
  - procedural geometry, so 0 asset bytes.
  - Tier caps: high <=2,000 figures and <=20k triangles; medium <=1,000; low points only (<=300).
  - A very gentle sway from one time uniform in the vertex shader, with no per-instance CPU work per frame. The sway stops under `reducedMotion`.
  - The `crowd` level (0..1) fills the stands section by section, in the `house:1..4` order, after the ribbons are on (lane C times it). It is lit or faded in place, never `scale(0)`. No faces, signs or text.
- **Low tier** (`shadowMapSize: 0`): the ball and hoop bases get a baked or blob contact shadow.
- **`src/scene/renderer.ts`: grain and vignette** as one merged TSL node in the existing `RenderPipeline`, not pmndrs postprocessing.
  - The grain starts subtle.
  - Tiers: high full, medium reduced, low vignette only with no grain.
  - With `reducedMotion` the grain is static. When seeking or paused, the grain seed is fixed, so captures repeat.
- **`src/scene/revealNodes.ts`, `reveal.ts`:** map `crowd`, the four banks and the ribbons. The key, rim and floor gloss follow the `house:*` levels. Every level change updates uniforms only, and no mesh toggles `visible` during the reveal. The existing `warmUp` (M3-W2) compiles the new materials.
- **`src/scene/quality.ts`:** per-tier grain, vignette, crowd, beam, lamp and reflection caps.
- **`src/scene/rig.ts`:** `END_FRAMES.court` changes only to the numbers lane C sends, in the same round.
- **`src/shot/frontdoor.ts`, `draw.ts`:** only if lane C asks for a change on the door side (ball size at `followThrough(1)`, `FOLLOW_DIM_MAX`).
- **Tuning:** every tunable value lives in one exported `COURT_LOOK` object, so one note changes one value.
- **Must not touch:** src/paths/, src/types/, src/main.ts, src/ui|state|input|audio/, src/data/, content/, public/ (no new assets), package.json.

## Lane C: camera-dev (src/paths/, tests/paths/)
- **`src/paths/reveal.ts`: end pose.** Tune the `end` pose (position, target, fov). It sends the final numbers to scene-dev for `END_FRAMES.court`. Aim for all four tunnel signs in frame at 390x844. If the court then reads too small, fall back on the jumbotron for the out-of-frame destinations (Decisions 5).
- **`src/paths/reveal.ts`: beams, ribbons, crowd.** Starting times, on the current beats:
  - 0.25 to 0.70 s: banks 1 to 4 start, 0.15 s apart (the existing `house:1..4` tweens, unchanged).
  - about 0.85 to 1.0 s: the ribbons switch on by themselves as bank 4 settles. There is nothing to animate.
  - 1.00 to 2.20 s: `crowd` goes 0 to 1, `power2.inOut`, under the jumbotron, rafters and first sign beats.
  - Banks, ribbons and crowd only rise, never dip. The jumbotron flicker stays the only flicker.
  - No new label, and the reveal stays 2.6 to 3.4 s. A skip lands every level at 1. Reduced motion keeps the same light order with the camera still.
- **`src/paths/reveal.ts`: tilt.** The camera still looks down at the ball while the banks come on, so most of each beam is out of frame. Bring the tilt up earlier, within the damping rule, so the sequence is seen (check 14).
- **`src/paths/track.ts`:** add the `crowd` channel, 0 in `DARK`. A test in tests/paths/ keeps `WORK_LIGHT` equal to the 0.1 off point in `COURT_LOOK`, as `poses.test.ts` does for poses.
- **Ball-size match** (camera-dev's note): at the crossfade, the door ball is about 105 px against about 45 px for the 3D ball at 1280x800, so it reads as a shrink. Fix it in `src/paths/frontdoor.ts`: the drop's start pose and fov, the crossfade timing, or a scale tween on `doorLayer`. If the door side has to change, send scene-dev one number.
- **Tuning:** every tunable value lives in one exported `REVEAL_TUNING` object. The M3-B damping hard rule still applies.
- **Must not touch:** src/scene/, src/shot/, src/types/, src/main.ts, src/ui|state|input|audio/, src/data/, content/, package.json.

## Needs the lead
- **Contract change, before the lanes start:**
  ```ts
  // src/types/scene.ts
  export type RevealLight = 'house:1' | 'house:2' | 'house:3' | 'house:4' | 'jumbotron' | 'rafters'
    | 'sign:projects' | 'sign:work' | 'sign:research' | 'sign:press'
    | 'crowd'; // 0 empty stands .. 1 full; 1 after init like every level
  ```
  The fallback, only if the key light can't follow `house:*` cleanly, is `| 'key'`. The 2026-12-25 lighting additions need no further contract change: there is no `'ribbons'` level.
- **Done in this spec's PR (lead): PRD line 85** (Storyboard 2, step 1) now says the stands fill after the lights, to match the new order. ADR-003 is accepted and carries the same amendment.
- **Captures:** test-runner's capture script (tests/e2e/) needs `?quality=high|low` runs and a `/court` deep-link still. Frame times run in headless Chromium (channel `chromium`, hardware GPU).

## Look-round protocol
1. **Round 0:** test-runner captures the merged build before any change, in artifacts/m3-l-court-look/round-0/. Both lanes then build their starting values and capture round 1.
   - **Round 1 is about lighting:** beams, ribbons, reflections and shadow depth. The floor and crowd are in the captures as simple first versions, and their notes wait for round 2.
   - **Round 2 onward:** floor, crowd, grain and vignette, plus any lighting notes left.
   - The mood reference under Goal is the only reference. No more images are coming.
2. **Notes:** Darian writes them as `<beat label>: <one parameter change>`, for example `end: key light a touch warmer`. The lead passes each note through exactly as written. A note that changes more than one value goes back to Darian to split.
3. **Routing:** light, beams, lamps, ribbons, reflections, shadow, floor, markings, crowd look, grain, vignette and door-side values go to scene-dev. Pose, fov, tilt, timing, eases, bank and crowd fill timing and the crossfade go to camera-dev.
4. **Applying a note:** one commit per note, changing only that value. The beat is re-captured at both sizes (and on both tiers for light, crowd or post changes) in round-<n>/.
5. **Rounds:** expect 2 or 3. If the look isn't settled after round 3, stop. The lead asks Darian whether to carry it to M4.

## Acceptance checks
1. [ ] typecheck and test pass in both lanes, with counts. M3-B's label, duration (2.6 to 3.4 s), skip, damping and no-`linear` tests still pass. Skip leaves every level, `crowd` included, at 1.
2. [ ] Captures, contact sheets in artifacts/m3-l-court-look/round-<n>/, at 1280x800 and 390x844, on the high and low tiers:
       - `reveal`: `dark`, `house`, `jumbotron`, `rafters`, `sign-projects`, `sign-work`, `sign-research`, `sign-press`, `end`
       - `frontdoor`: `crossfade`, `drop`, `end`
       - the `/court` deep link
       - `end` again with `?forceWebGL=1`
3. [ ] Lighting: the court has exactly one shadow-casting light, the key, and its only other lights are the rim and ambient (asserted by a test). The `/court` deep link arrives lit and full, and matches the reveal `end`.
4. [ ] No rebuilds: a 0-to-1 sweep of every `RevealLight` (`crowd` included), and a full intro, leaves `renderer.info.programs` and every court material's `version` unchanged. No frame goes over 50 ms.
5. [ ] Floor: it is procedural (no new files in public/). The planks and every listed line are visible at `end` at 1280x800. No text, no logos, no green (reviewer).
6. [ ] Crowd:
       - at most 2 draw calls, with instance and triangle caps per tier (asserted by a test);
       - the low tier draws points only, with no silhouette mesh (asserted by a test);
       - empty at `dark`, `house` and `jumbotron`, part full at `rafters`, a full house at `end`;
       - silhouettes in the lower bowl and phone lights in the upper stands, with no faces, text or `scale(0)` entrances (reviewer);
       - the sway stops under `reducedMotion`.
7. [ ] Grain and vignette:
       - one node in the existing pipeline, with no new dependency;
       - grain off and vignette on for low, reduced on medium (asserted by a test);
       - static under `reducedMotion`;
       - two captures of the same label match within a small pixel tolerance.
8. [ ] Low tier: the ball and hoop bases look grounded without realtime shadows (reviewer).
9. [ ] Ball match: at the crossfade midpoint, the door ball and the 3D ball diameters are within 15% of each other at both sizes (test from the projection, confirmed in captures).
10. [ ] End frame:
        - `endPose('reveal')` matches `END_FRAMES.court` within 1 cm and 0.5 deg;
        - all four tunnel signs, the jumbotron and the rafters are in frame at 1280x800;
        - at 390x844, either all four signs are in frame, or Darian accepts the jumbotron fallback in a round, and the reviewer records which.
11. [ ] Budgets:
        - the court adds 0 asset bytes (total <=1.5 MB);
        - the 3D chunk grows by <=8 KB gz in total, lighting additions included (reported from round 1), and the entry and front-door chunks are unchanged. If a round goes over, the lane stops and reports; it does not raise the number;
        - in headless Chromium on the hardware GPU, high tier at 1280x800, p95 frame time is <=16.7 ms through the reveal and over 10 s at `end`;
        - with `?fps=30` on the low tier, no frame goes over 50 ms;
        - Darian's phone holds a steady 30+ fps.
12. [ ] 0 console errors and 0 three.js deprecation warnings on WebGPU and WebGL 2. Simple mode is untouched, with Lighthouse a11y still 100.
13. [ ] Lighting caps (tests, per tier):
        - beam, lamp, reflected-cluster and triangle counts are within the table, and every beam has a cluster at its top;
        - the effects add at most 4 draw calls, and the low-tier court totals <=60 draw calls and <=100k triangles;
        - beam overdraw, computed from the projection at every reveal label at both sizes, is within the table;
        - no beam contains the camera at any point of the drop or reveal.
14. [ ] Order, beams then ribbons then crowd:
        - lamps, beams, streaks and ribbons are off at `dark` and `house` (test);
        - banks start in the order 1, 2, 3, 4, and `crowd` leaves 0 only once every house level is >=0.99, where the ribbon formula gives >=0.9 (test);
        - house and crowd levels never fall during the reveal (test);
        - at 1280x800, the `jumbotron` still shows beams from at least two banks and no crowd, and the `rafters` still shows both ribbons (reviewer).
15. [ ] Lighting at `end` (reviewer):
        - beams from all four banks are at least partly in frame at 1280x800, and banks 1 and 2 with their lamps at 390x844; both ribbons are in frame at both sizes;
        - lamp streaks read stronger than the key highlight;
        - signs, jerseys and the jumbotron stay clear through the beams;
        - beams have no hard edges or floor cuts, and nothing reads teal or green.
16. [ ] Haze: brightness drift is <=10%, off on low and static under `reducedMotion` (test). Check 7's repeat-capture match also holds with beams on.

## Out of scope
- The shoot-around "alone" return (the crowd and house lights fade to the key on `/personal`, then come back in under a second on back to court). It is an M5 item per ADR-003, with its contract specced then.
- Crowd in the rooms, and crowd sound (M6).
- Other rooms' lighting (M4-M6), walk-ins, dust motes (the beams' soft haze is in scope, particles are not).
- True volumetric lighting, ray marching, mirror or screen-space reflections, moving beams, and ribbon reflections in the floor.
- Chromatic aberration and lens dirt.
- Changes to the bloom settings, unless a note asks for one. On high, the new lamps and ribbons glow through the existing bloom as it is.
- CC0 textures or GLBs.
- The floor spots (M5).
- Type (the type look pass).
- Jumbotron UX, HTML and CSS.
- Any change Darian did not note after round 1.

## Decisions (Darian 2026-12-24)
1. Floor: warm honey maple.
2. Markings: plain lines first. Painted keys come later as a note. The centre mark stays blank until Darian supplies one.
3. Grain starts subtle and is tuned in rounds. The low tier keeps the vignette and drops the grain.
4. Reference images are welcome for round 1. (Closed by 15.)
5. Portrait: aim for all four tunnel signs at 390x844. Fall back on the jumbotron if the court gets too small.
6. The grain change is recorded as ADR-003, which also adds the dark, crowd, alone direction.
7. Frame times run headless (Chromium on the hardware GPU). No headed browser.
8. Crowd style: both. Silhouettes in the lower bowl, lit by the house lights, and phone-light points in the upper stands. The low tier draws points only.
9. Crowd motion: a very gentle sway, stopped under reduced motion.
10. End frame: a full house.

### Darian 2026-12-25
11. Four lighting additions: visible cool beams from the roof, lamp clusters on trusses as their sources, two thin blue-white ribbons around the stands, and lamp streaks in the floor stronger than the key highlight.
12. Reveal order: beams one bank at a time, then ribbons, then the crowd. This replaces the crowd filling in step with the house lights.
13. Round 1 is about lighting. The floor and crowd start as simple first versions and are tuned in later rounds.
14. The result is stylised, not photographic.
15. No further reference images are coming. The mood described under Goal is the reference.

## Open questions for Darian
None.
