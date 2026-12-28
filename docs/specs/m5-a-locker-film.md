# M5-A: Locker room and Film room (walk-ins and rooms)

**Owners:** lead, scene-dev, camera-dev, ui-dev, content-dev, test-runner   **Branch:** `feature/m5-a`, lanes cut from it, one PR   **Status:** approved by Darian 2026-12-26 for the rough version; dressing after Darian's notes

## Goal
Build "Got Traded" and "The Chase-down" and the two rooms they end in, on the Walk of Fame's pattern. PRD: Storyboards 5 and 6, Walk-ins. Treatments: `docs/walkins/locker-room/treatment.md`, `docs/walkins/film-room/treatment.md`.

**Covers:** FR-7 to FR-13, FR-24, FR-26. Under 9 s each. $0, no new dependencies. The only asset files are logos.

## Build order
| Step | Work | Who |
| --- | --- | --- |
| 1 | Contracts, `main.ts` made general, docs amendments; then the new fields and three past jobs | lead, then content-dev |
| 2 | **Rough**, three lanes, plain shapes. A1: **prove the Film flattening first, on WebGPU and `forceWebGL=1`**, then both sets. A2: template, both paths, the turn. A3: labels, swipe and buttons, Skip | scene-dev, camera-dev, ui-dev |
| 3 | Merge, switch both rooms on, captures. **Stop: Darian's notes, on the phone** | lead |
| 4 | Logo files and jersey colours, then **dress**: A4 materials and light, A5 room CSS then sound, A6 timing notes | content-dev, then scene-dev, ui-dev, camera-dev |
| 5 | Checks, one look at captures, one review, one PR | test-runner, reviewer, lead |

In the rough version every jersey is neutral and every logo spot is blank.

## Contracts (lead, `src/types/`)
```ts
// scene.ts
/** Props that move in a walk-in: 0 before, 1 finished. All 1 after init, so deep links show the finished room. Not lights: black and "back" never touch them. */
export type RoomMove = 'room:move:1' | 'room:move:2' | 'room:move:3';
// SceneLighting, widened:
setLightLevel(light: RevealLight | WalkLight | RoomMove, level: number): void;

/** One direction the standing visitor can face. `id` is the exhibit faced; null is the middle, the room's end frame. */
export interface RoomStop { id: string | null; pose: CameraPose }
// SceneApi, new. Left to right, for the current screen shape. Empty when one view shows everything.
roomStops(room: PlaceId): readonly RoomStop[];

// paths.ts, PathApi
/** Turns the standing camera (M5). `from` is where it stands; ignored if a turn is already running, which carries on from where it is. Resolves when it settles. skipToEnd() lands it at once. */
turnTo(to: CameraPose, from: CameraPose): Promise<void>;
/** `pose`: where the visitor stands now. Left out: the room's end pose. */
back(from: RoomId, pose?: CameraPose): Promise<void>;

// exhibit.ts, both Locker room only
/** File name in public/assets/work/, e.g. "bci.png". None: a blank spot. */
logo?: string;
/** Jersey colour, "#RRGGBB". None: a neutral jersey. */
jersey?: string;
```
Moves can't simply join `WalkLight`: `buildBack` fades every light to 0, so the door would shut and the tape would restart as the visitor leaves. In `track.ts` they get their own channels, outside `BLACK`, inside `WALK_LIT`.

**Template (camera-dev, `src/paths/_template.ts`).** `WalkInSpec` takes either today's `shots` + `fromZ` + `settle`, or `keyed`. The old branch is not edited, so the Walk of Fame's recorded poses stay identical.
```ts
/** Tweens from the key before it. Position, target and lens may run at different times. */
export interface CameraKey extends Cue { beat: string; position?: Partial<Vec3>; target?: Partial<Vec3>; lens?: number }
export interface KeyedShot {
  from: { position: Vec3; target: Vec3; lens: number };
  keys: readonly CameraKey[];           // must land on the end pose, or the build throws
  shake?: ReadonlyArray<{ beat: string; at: number; duration: number; metres: number; hz: number; decay: boolean }>;
}
// WalkInSpec: keyed?: { wide: KeyedShot; tall: KeyedShot };  endTall?: same shape as `end`
// LightCue.light also accepts RoomMove; reduced.still lists all three moves
```
Shake is a function of time, so seeks repeat. Camera damping cuts a 12 Hz shake to about a fifth; stay at 6 Hz or below.

**`endTall`: phones get their own end pose** in these two rooms. `rig.ts` and `poses.ts` hold it, and `endFrame()` and `endPose()` pick it when width over height is below 1. The Walk of Fame keeps its single pose.

---

## Locker room (origin x = 80, local metres)
One set: hallway, door, round room. The only place swap is in `hold`.

| Part | Place |
| --- | --- |
| Ring | Centre (0, 0), locker faces at radius 4.6. 28 equal bays, 12.86 degrees and 1.04 m each. Bay 0 is straight ahead (-z), negative is left |
| Door | Takes the three bays behind (13 to 15): a flat wall at z = 4.34 with an opening 1.2 x 2.2, hinged at x = -0.6, swinging into the room |
| Hallway | 2.4 wide, 2.7 high, z 12 to 4.34, meeting that wall |
| Bay 0 | A plain divider between the two sides |
| Exhibit lockers | Work in bays -1, -2, -3, -4; leadership in 1, 2. The first of each side is nearest the middle, the rest follow in data order |
| Other bays | Plain closed lockers: no jersey, no logo, no glow, not clickable |

**An exhibit locker** is open, 2.2 m high: logo on top, jersey hanging below in the company colour, blank plate at the bottom. Company and title are HTML over the plate. The whole locker is clickable. A logo is a picture file; nothing else in the room is lettered.

**How many fit**
- **4 work + 2 leadership (today):** all six in one desktop view.
- **Fewer:** the same poses; bays without an exhibit are plain.
- **Up to 4 a side:** still one desktop view.
- **5 to 10 a side:** no code change. Desktop then gets the phone's turning view and buttons too.
- **Over 10 a side:** the extra ones are only under "In this room".

| Beat | Time (s) | Camera | Light and moves |
| --- | --- | --- | --- |
| `turn` `pull` `tunnel` `hold` | 0, 1.1, 2.8, 3.2 | Shared approach, the tested 3.5 s version | Court to black, swap at 3.27 |
| `buzz` | 3.5 | z 8.0 to 5.1 by 5.6, eye 1.6, lens 62. Eyes dip to the phone | `spot:1` phone glow. `move:1` 0 to 0.5: phone up, two jolts |
| `door` | 5.0 | Still from 5.6 to 6.0 | `move:1` to 1: phone away by 5.5. `rise`: line of light under the door, then the spill. `move:2` door, 5.7 to 6.3 |
| `locker` | 6.5 | Walks in 6.0 to 8.2, `sine.inOut`. Eyes and lens (36) on bay -1 by 7.1, back by 8.3 | `fill` from the opening, `key` on bay -1 at 6.8. `move:3` plate 7.2 to 7.5, then `spot:3` its jersey 7.5 to 7.8, `spot:2` the other exhibit lockers from 7.6 |
| `end` | 8.4 | Still | All at 1 |

| End pose | Position | Target | Lens | What it shows |
| --- | --- | --- | --- | --- |
| Desktop | (0, 1.6, 3.2) | (0, 1.3, -4.6) | 52 | Bays -4 to 4, inside 90% of the width |
| Phone, middle | (0, 1.6, 0) | (0, 1.25, -4.6) | 56 | Bay 0, and about half of bays -1 and 1 |

- **Whose plate slides in:** the first work exhibit with status Current, otherwise the first work exhibit (today BCI). That exhibit always takes bay -1, so the camera path never depends on the data.
- **Phone in hand:** swap arrows, no words. At least 25% of the screen's height at both sizes. The plate is at least 100 px wide as it lands.
- **The phone follows the real camera**, not a room position: damping lags the eyes by several centimetres, a lot at arm's length. `hall.ts` passes the camera to the room's `update`, and also calls `update` from `renderNow`, or captures would miss it.
- **Hide props by moving them out of view, never with `visible = false`.** Pre-warming skips hidden meshes, so the phone would stutter on arrival.
- **Hallway ignores `fill`, `key` and `spot:2`/`3`:** lights pass through a shut door.

### Turning the head (phone)
From the centre every locker is the same distance away, so each settles at the same place and size: about 180 x 380 px on a 390 px screen, neighbours half showing.

| Topic | Rule |
| --- | --- |
| Stops | One per exhibit locker plus the middle, left to right: seven today. `roomStops()` builds them from the exhibits. Same position, eye target 1.25 m high on the ring, lens 56 |
| One step | 0.45 s, `power2.out` |
| Several steps (Tab) | `sine.inOut` at 75 degrees a second, at least 0.45 s |
| Path | By angle around the visitor, always the short way past the middle, never past the door. Under 150 degrees a second |
| Ends | No wrapping. The button at the end is `aria-disabled` and keeps focus |
| Again while turning | A new swipe or press moves the goal on from the last goal, starting from the current angle |
| Reduced motion | Cuts to the stop, no turn |

**Who does what:** camera-dev owns the turn (new `src/paths/turn.ts`, on the director, all lights at 1). ui-dev owns the controls (new `src/ui/roomTurn.ts`). `main.ts` holds the current stop and joins them. Nothing in either module names the Locker room: any room whose `roomStops()` isn't empty gets it.

**Input**
- **Swipe:** reuse `createCourtSwipe` as it is (`src/input/courtSwipe.ts`): 48 px or more, within 600 ms, touch and pen only, second finger cancels. Up and down do nothing.
- **Direction:** the finger drags the room, as in a photo viewer, so a left swipe shows the locker to the right. The court works the other way (a left swipe goes to the left tunnel). One constant flips it if Darian prefers.
- **Swipe or tap:** they can't clash. A tap moves 8 px or less (`picking.ts`), a swipe 48 or more; anything between does nothing. The plate link must not cover the locker, because a swipe can't start on a link.
- **Tap** on any exhibit locker opens it, half-showing ones too. A running turn lands at once, that locker becomes the current stop, and Close returns there.
- **Panel open** (an exhibit or "In this room"): swipe, arrows and buttons are off.
- **iOS edge swipe back:** presses that start within 24 px of the screen's edge are ignored already.
- **Buttons:** "Look left" and "Look right", 44 px, beside the locker. The left and right arrow keys do the same.
- **After a walk-in** the controls switch on at `end`; the press that skipped it can't also turn.

**Other cases**
- `/work` starts in the middle. `/work/<id>` opens with that locker behind the panel.
- **Resize or rotation:** a running turn lands, and the current stop is posed again. In a wide view the room shows its end pose; back in a tall view, the last stop returns.
- **Back to court** works from any stop: `back()` gets the current pose, dims and steps back from there.
- `showPlace()` in `main.ts` (line 93) must use the current stop, or opening and closing an exhibit would snap to the middle.

## Film room (origin z = 80, local metres)
**Making the tape.** No render-to-texture, and not an open window either. Seen from the end pose, a window would show the court from a new angle, with cut-off arms and a visible box behind the wall. Instead:
- The tape is real, unlit geometry around a fixed eye at (0, 2.65, -3.9). The court slides under the runner (`move:1`), so the camera stays put. The tape's floor is 0.85 m below the room's, so 2.65 here is 3.5 m on the tape.
- During `freeze`, at 6.2 s with the camera still, one shared vertex step flattens the tape along the eye's own lines of sight onto the screen (z = -6, 4.0 x 2.25). From that eye nothing changes, so the switch is invisible. The camera then backs away from a flat picture.
- **What hides it:** before the switch, the room's meshes are off (never its lights, which would recompile shaders). After it, and on deep links, the tape is 2 cm behind the screen opening, whose wall masks the overflow. All in a function of `move:3`, below or above 0.5.
- **Cost:** about 11 to 13 draw calls, no extra pass, no extra lights. Unlit materials also stop the projector lighting the tape, and the reverse. Tape geometry starts 0.2 m in front of the eye. Nothing on the tape uses the shader clock, so a pause is a real pause.
- **Fallback** if the flattening fails on either renderer: the open window, shown to Darian as such.

| Beat | Time (s) | Camera | Light and moves |
| --- | --- | --- | --- |
| `turn` `pull` `tunnel` `hold` | 0, 1.8, 2.7, 3.1 | Shared approach, `turn` on `sine.inOut` | Court to black, swap at 3.17 |
| `sprint` | 3.4 | Tape height 2.1, lens 53 (24 mm), handheld at 2 Hz | `key` floodlights. `move:1` 11 m of court, swap to 5.3, `sine.in`; the carrier stays ahead, closing |
| `pin` | 5.2 | Up to 3.5 by 5.6, level, glass 1.6 m ahead. One shake, 5.55 to 5.8 | `move:2` ball and hands to the glass at 5.55. `spot:1` one white flash, 0.2 s |
| `freeze` | 5.8 | Still | `drape` drains the colour. `move:3` flattens at 6.2 |
| `reveal` | 6.4 | Back to the end pose by 7.9, `power3.inOut` | `rise` projector beam, `fill` room glow, `spot:2` tapes at 7.4 |
| `end` | 8.2 | Still | All at 1 |

| End pose | Position | Target | Lens |
| --- | --- | --- | --- |
| Desktop | (0, 1.6, 0) | (0, 2.1, -6) | 50 |
| Phone | (0, 1.6, 1.7) | (0, 2.0, -6) | 62 |

- **Tapes:** on a shelf at z = -4.8, two columns, spines 1.4 x 0.5, rows centred at y 0.6 and 1.15. That is about 150 px wide on a phone, enough for a title.
- **Whiteboard:** left of the screen, X's and O's as drawn shapes. On a phone it may be out of frame; the screen and all four tapes may not.
- **Hands** belong to the tape, not the camera, so they stay on the glass in the pull-back.

**Check in the shared approach, because this tunnel is behind the camera:**
1. The 3.4 s timing itself is untested (2.8 and 4.2 s pass). Add it to `approach.test.ts`: under 150 degrees a second, clear of the stands.
2. The visitor starts 0.7 m from the mouth, inside the portal's frame, so its lit edge passes close on the left. Capture 0.9 s at both sizes.
3. On a phone, the mouth is in the middle half of the screen at `pull`. Today only the Walk of Fame is tested for this.

---

## Labels (ui-dev, new `src/ui/roomLabels.ts`; `frameLabels.ts` is untouched)
`ui.placeRoomLabels(spots: ReadonlyArray<{ id: string; rect: ScreenRect | null }> | null)`. Text and links come from the exhibits.
- **Tapes:** the title sits on the spine.
- **Lockers, desktop:** company and title under each locker, in one row, no wider than the locker's bay.
- **Lockers, phone:** nothing follows the lockers. Every stop puts its locker in the same place, so one fixed plate under it shows the current locker. It fades out as a turn starts and back in, with the new text, as it settles.
- **Phone, middle stop:** "Work" on the left, "Leadership" on the right, and "Swipe to look around" until the first turn.
- **Tab** goes left to right. On a phone all links stay in the page, transparent but focusable (never `hidden`, which would drop focus); focusing one turns to its locker.
- **Focus after a walk-in:** desktop, the locker whose plate slid in. Phone, "Look right", so the view stays in the middle.
- If a label would be under 44 px or overlap a control, the room shows only "In this room".

## What is hard-wired to the Walk of Fame
| Where | Change | Owner |
| --- | --- | --- |
| `main.ts` 42, `ui/index.ts` 58 | One `WALK_ROOMS` list in `main.ts`, passed to `mountUi` as `walkRooms` | lead, ui-dev |
| `main.ts` 123-144, 611 | Labels for any walk room; pick targets come from the exhibits | lead |
| `main.ts` 396, 475 | Wrappers accept `RoomMove` | lead |
| `main.ts` 518 | Prepare the Walk of Fame, then Locker, then Film, one at a time while idle on the court | lead |
| `main.ts` 570 | `back()` gets the pose the visitor is standing in | lead |
| `main.ts` 690, 695 | Debug labels and `seek` for every walk room | lead |
| `hall.ts` 52-53, 464 | Both rooms load with `import()`. `startPreheat` **drops** a request while another runs: queue it | scene-dev |
| `paths/index.ts` 31, `harness.ts` 126-129 | Add both walk-ins | camera-dev |
| `ui/index.ts` 211 | `interrupted` names the room being left | ui-dev |
| `skip.ts` 12, 14 | "Skip to the Locker room", "Skip to the Film room" | ui-dev |
| `audio.ts` 175, `walkSounds.ts` 21, 141 | Room reaches the sound; each room has its own beats and times | ui-dev |

## Content (content-dev)
**Step 1**
- `schema.ts`: `logo` and `jersey` only on `work`; `logo` is a plain file name, `jersey` is `#RRGGBB`. A test checks that each named logo file exists.
- `exhibits.ts`, right after BCI, plus a placeholder `content/<id>.md` each (Darian confirmed these 2026-12-26). All: `room: 'work'`, `wall: 'work'`, status Past, one line `PLACEHOLDER`. BCI's entry doesn't change.

| `id` | Title and org | Role | Year |
| --- | --- | --- | --- |
| `vancity` | Vancity | Data and People Analytics | May to Aug 2026 |
| `worksafebc` | WorkSafeBC | Analytics Solutions Engineer | Jan to Dec 2025 |
| `translink` | TransLink | Software Test Analyst | Jan to Sep 2024 |

- `pages.ts`: no "C" after a title, and the second heading reads "Leadership". The `captain` field stays in the data, unused.

**Step 4**
- Small web copies in `public/assets/work/`: 512 px or less, 20 KB or less each. Sources are in PROGRESS, "Resume here" point 3.
- Jersey colours are read from each logo, never guessed. SFU Surge is the purple of its banner.
- **For scene-dev:** BCI and TransLink are both dark navy, which can go black on dark wood under warm light. Both must read as blue at `end`. Company colours are exempt from the room palette rules.

## Files per owner
| Owner | Files | Small fixes from PROGRESS |
| --- | --- | --- |
| lead | `src/types/{scene,paths,exhibit}.ts`, `src/main.ts`, `docs/PRD.md`, `index.html` | All three lead items |
| scene-dev | `src/scene/{hall,layout,rig,walk,lighting}.ts`, `rooms/{common,work,research}.ts`, new `rooms/{workLook,researchLook}.ts`, `tests/scene/` | All except `setQuality`, which nothing calls yet |
| camera-dev | `src/paths/{_template,track,director,tuning,poses,index,harness}.ts`, new `{work,research,turn}.ts`, `tests/paths/` | Stale comments |
| ui-dev | `src/ui/{index,skip}.ts`, `hall.css`, new `{roomLabels,roomTurn}.ts`, `rooms/{work,research}.css`, `src/audio/`, `tests/ui/` | All three ui items |
| content-dev | `src/data/`, `content/`, `scripts/prerender.test.ts`; logo files in `public/assets/work/`, lent by scene-dev for this task (**needs the lead:** the ownership hook) | |
| test-runner | `tests/e2e/`, `artifacts/m5-a/` | |

No lane edits another's files, `rooms/projects.ts`, `paths/projects.ts` or `rooms/projects.css`.

**Docs amendment (lead)**
- PRD line 65: "each walk-in stays under 9 seconds (Darian 2026-12-26)", dropping the exception. Line 110: "about 8 s in all". ADR-002 line 113: "Walk-ins stay under 9 s". The worked example (lines 410-417) points to the treatment for times.
- PRD Storyboard 5: step 1, the phone shows a trade icon. Step 2, "a round room, work on the left of the curve, leadership on the right; each locker has the company logo, a jersey in the company colour, and a plate with company and title; a phone turns to one locker at a time". Drop the chair, the crest and the captain's "C".
- PRD tables: add `logo` and `jersey`; mark `captain` unused; add the three jobs; drop "with C" and "no C" (lines 135, 177, 178).

## Cases, both rooms
- **Late room:** waits in black at the swap, then plays on. One retry, then simple mode. A late or missing logo leaves its spot blank.
- **Skip:** any input lands on `end`, moves included, through black if the room isn't on yet.
- **Interrupted** (browser back, Motion off): court lit, moves back to 1, sound gone.
- **Back to court:** 0.9 s. Lights fade, but the door stays open and the tape stays flat.
- **Deep links:** finished, lit room, no walk-in. **Simple mode:** same exhibits, no canvas.
- **Reduced motion with Motion on:** same labels in 2.4 s, all moves at 1 from the swap, so no sprint, shake, flash or phone. The camera never moves on screen.

## Sound (ui-dev, in code)
Shared: crowd falls away, rumble. Locker: two buzzes, footsteps that stop, latch and hinge, a solid click at 7.5. Film: fast steps, breath, crowd rising, slap at 5.55, a cut to projector hum, whoosh, hum gone within 4 s of `end`. Turning is silent.

## Budgets (limits, gzip)
Each room's own chunk 10 KB; main 3D chunk no bigger than now (244.0 KB); paths +4 KB; entry JS +2.5 KB; CSS +2 KB per room; sound +3 KB. Logos 120 KB in all, loaded with the room (the room limit is 1.5 MB). Draw calls per room, low / medium / high: 40 / 55 / 70. Triangles: 50k / 80k / 120k.

## Acceptance checks
1. [ ] Labels are exactly the two tables' beats, `end` under 9 s (unit).
2. [ ] The Walk of Fame matches `walk-of-fame.recorded.json`, unedited (unit).
3. [ ] Contact sheets show every beat of both walk-ins at 1280x800 and 390x844, the Film turn at 0.9 s, and all seven phone stops.
4. [ ] One place swap per walk-in, with every light at 0 (unit).
5. [ ] The camera stays 0.3 m clear of walls, door leaf, lockers and shelf, and turns under 150 degrees a second, head turns included. The Film room counts from `reveal` (unit).
6. [ ] Desktop `end`: every exhibit locker is fully in frame for 4 + 2, 1 + 2 and 4 + 4. Film `end`: the screen and all tapes, at both sizes (unit).
7. [ ] Phone: at each locker stop that locker is centred and fully in frame; in the middle, parts of both sides show (unit).
8. [ ] Film: frames just before and after 6.2 s look the same at both sizes, on both renderers (capture diff, under 1% of pixels).
9. [ ] With test data, a fifth work role, a third leadership role and a fifth study each get a locker or tape, and a stop, with no code change. No `logo` or `jersey` gives the neutral look (unit).
10. [ ] Swipe, both buttons, arrow keys and Tab each settle on the right stop. A tap on an exhibit locker always opens it; a swipe never does; nothing turns while a panel is open; an edge swipe does nothing (unit; one browser run).
11. [ ] Closing an exhibit, rotating the phone, and Back to court behave as written from a side stop (unit, browser).
12. [ ] Skip in every beat, browser back mid-walk, deep links, simple mode and reduced motion behave as in Cases (unit; one browser run per room).
13. [ ] Every locker and tape has an HTML link of at least 44 px when shown, clear of all controls, reachable by Tab.
14. [ ] No console errors on WebGPU or `forceWebGL=1`, headless. Draw calls, triangles and sizes are within budget.
15. [ ] Sound: silent while muted, each beat once, silent 0.2 s after a skip or on leaving (unit).
16. [ ] Text contrast is 4.5 or more in both rooms' CSS. No 3D lettering outside the logo pictures.
17. [ ] Darian, on the phone: "traded, new locker" and "it was tape" both read without a caption, and swiping round the lockers feels natural.

The rough version must pass 1, 2, 4 to 8 and 10 to 12. The rest waits for the dressing.

**Tests that encode the old behaviour**
- Paths: `approach.test.ts` 201-205; `labels.test.ts` 32-38; `walk.test.ts` 496-507 (keep education, personal, press); `poses.test.ts` (tall poses); `clearance.test.ts` (two rooms).
- Scene and ui: `layout.test.ts` 10-35; `focusLoss.test.ts` 55-60; `walkSounds.test.ts` 186-191; the "C" in `tests/ui/fixtures.ts` 85.
- Counts, 27 routes to 30 and 16 exhibits to 19: `content.test.ts`, `pages.test.ts`, `schema.test.ts` 50, `prerender.test.ts` 59-62; in e2e, `no-js.spec.ts` 15 and `wire-routes.spec.ts` 4-9.
- Other browser specs that visit `/work` are updated in M6.

Until M6: lint, typecheck, unit tests, build, and only the browser checks above. No performance loops, no full e2e.

## Out of scope
- Press room, rafters, shoot-around (batch B). Any change to the Walk of Fame or the court.
- Turning the head in other rooms, a view that follows the finger, pinch or tilt.
- Exhibit stories, BCI's title, new fonts, the locker shelf (highlights), the tape's title card.
- Render-to-texture, models, sampled sounds.

## Open questions for Darian
None block the rough version. Darian judges the swipe direction on the phone at step 3.

## Amendments after the rough version (Darian 2026-12-27)
Darian: the Locker room is "awesome", its layout stays. These replace anything above that disagrees.

**Locker room, dressing**
- **Plate:** one plate per exhibit locker, built into the locker's header above the jersey, in the company colour with a trim edge. It carries the logo and, under it, company and title. A small lamp on each locker shines on the logo; this is the brightest thing on the locker.
- **Size:** about 0.95 x 0.7 m at the top of the locker, jersey below. The old logo disc and dark lower plate go.
- **Text stays HTML**, placed exactly on the plate's text area so it looks printed on it: no box, border or background of its own, at least 4.5 contrast on the company colour, 44 px target. `screenRect` returns that text area (`userData.screenBox`). It shows on desktop for every locker, on a phone for the current one. The labels under the lockers and the fixed phone plate go.
- **Jersey** in the company colour with trim. BCI navy must read as blue.
- **The plate that slides in** is the whole header plate, then its lamp comes on, then its jersey.

| Exhibit | Jersey and plate | Trim | Logo source |
| --- | --- | --- | --- |
| `bci` | #00365B | #1BA1B4 | bci.png |
| `translink` | #0179C1 | #FFFFFF | TransLink_Logo.jpeg |
| `worksafebc` | #F79020 | #010101 | WSBC_Logo.jpeg |
| `vancity` | #F04E39 | #FAF2E4 | Vancity_Logo.jpeg |
| `malaysia-singaporean-club` | #BC292A | #FEF6ED | MSSC logo.png |
| `sfu-surge` | #3B4DB0 | #FFFFFF | redrawn: white disc, bolt in #3B4DB0 |

**Locker room, walk-in: 8.7 s.** The trade must be unmissable.
- The phone comes up large and near the middle, buzzes, and reads **YOU HAVE BEEN TRADED**: at least 45% of the screen's height on a phone and 40% on desktop, up and still for at least 0.9 s, then lowers in one smooth move as the light appears under the door. Real words on the prop (CLAUDE.md exception); swap arrows may sit above them.
- Beats: `buzz` 3.5, `door` 5.3, `locker` 6.8, `end` 8.7. The hold at the door stays.

**Film room, walk-in: "The Layup", 8.7 s.** No chase-down, block, other player, shake or white flash.
- Darian drives and lays the ball up; it kisses the glass, drops through the hoop and the net moves. The tape freezes with the ball in the net, then the pull-back.

| Beat | Time (s) | Camera (tape height, eye) | Moves |
| --- | --- | --- | --- |
| `drive` | 3.4 | 1.8 m, two dribbles, soft handheld | `move:1` court slides past, ball bounces at the right hand |
| `layup` | 5.0 | Rises to 2.9 m by 5.7, eyes on the hoop | `move:2` starts: right hand lifts the ball, releases at 5.6 |
| `score` | 5.8 | Hangs, then still from 6.4 | `move:2` ends 6.6: glass, rim, net, ball just under the rim |
| `freeze` | 6.6 | Still | `drape` drains the colour, `move:3` flattens at 6.85 |
| `reveal` | 7.0 | Pull-back to the end pose by 8.4 | as before |
| `end` | 8.7 | Still | All at 1 |

- **Shared numbers for both lanes:** the fixed eye stays at (0, 2.65, -3.9), level. The tape's floor is now 0.25 m below the room's, so 2.65 is 2.9 m on the tape; the glass is 1.6 m ahead and the rim at 3.05 m on the tape. At `freeze` the rim, net and ball are all inside the screen at both sizes. At most the right hand and forearm show, and they are down by `freeze`.
- `spot:1` is unused.

**Kept as built:** swipe direction, the middle as the phone's first view, everything else.

**Lettering in 3D (Darian 2026-12-27, second note).** Darian: names laid over the scene make the objects look empty; they should be part of the actual frame, in every room. This replaces "Text stays HTML" for plates and tapes above.
- **Locker plates and tape spines** carry their own text, painted in the scene from the exhibit data: company and title on a plate, the title on a tape. Crisp at both sizes, 4.5 contrast or more, never cut off or broken mid-word.
- **HTML on top is an invisible link** with the same words, exactly over the object, with a visible focus ring. The label boxes, the row under the lockers and the phone's fixed plate go. `screenRect` returns the whole plate or tape.
- **Walk of Fame frames** (follow-up in this batch, `rooms/projects.ts` and `frameLabels.ts`): each frame holds its icon and its name inside the frame, in the Royal style and Texturina; the HTML plaque under it becomes an invisible link. No change to the walk-in or the hall.

**Third note (Darian 2026-12-27).** Darian likes all three rooms; one change, then the batch moves on.
- **Logo on the jersey,** large on the chest, no longer on the plate. The lamp lights the jersey.
- **Plate:** company, title and dates, for example "Jan 2024 - Sep 2024", with clear padding on every side; nothing squeezed.
- Dates come from the exhibit's `year` field, from Darian's old site: TransLink Jan 2024 - Sep 2024, WorkSafeBC Jan 2025 - Dec 2025, Vancity May 2026 - Aug 2026, BCI Sep 2026 - Present, Malaysia-Singaporean Club May 2024 - Apr 2025, SFU Surge Sep 2023 - Oct 2025.
