# M4: Walk of Fame (walk-in, room, Royal style, court button row)

**Owners:** lead, scene-dev, camera-dev, ui-dev, test-runner   **Branches:** `feature/m4-<n>-<name>`, cut from feat/portfolio   **Status:** approved by Darian 2026-12-26 (Texturina everywhere, Data in the centre frame)

## Goal
Build the Walk of Fame walk-in, "The Induction", and its room in the Royal style. The camera turns on the court, flies into the red tunnel and comes out in a grand hall that starts dark and ends bright. PRD: Storyboard 4, Walk-ins, Director workflow. Treatment: `docs/walkins/walk-of-fame/treatment.md`. Style: ADR-004.

**Covers:** FR-7, FR-9 to FR-13, FR-16, FR-17, FR-20, FR-21, FR-24, FR-26.

## Build order
| Step | Task | Owner | Needs |
| --- | --- | --- | --- |
| 1 | M4-0 Contracts, then groundwork (one branch) | lead, then scene-dev | approval |
| 1 | M4-4 Desktop court button row | ui-dev | approval, runs beside M4-0 and M4-1 |
| 2 | M4-1 Greybox walk-in, then `main.ts` wiring | camera-dev, then lead | M4-0 |
| | **Stop: Darian's timing and camera notes** | Darian | M4-1 |
| 3 | M4-2 Dress and light | scene-dev | greybox approved |
| 3 | M4-3 Royal HTML | ui-dev | M4-0, M4-4 merged (same CSS), question 1 |
| 4 | M4-5 Sound | ui-dev | greybox approved, M4-3 |
| | **Stop: Darian's look notes** | Darian | M4-2, M4-3 |
| 5 | M4-6 Reusable pattern | camera-dev | look approved |
| 6 | Full e2e once, then the M4 gate | test-runner | all |

---

## M4-0 Contracts and groundwork
camera-dev can't start without this. Today only one place is visible at a time (`src/scene/hall.ts:151-158`), rooms have no light levels (`hall.ts:82-85`), and the paths can't switch places (`src/types/paths.ts:32`).

**Lead, `src/types/` (proposed):**
```ts
// scene.ts. Kept apart from RevealLight, so the reveal and its tests don't change. All are 1 after init.
export type WalkLight =
  | 'tunnel'                                        // corridor strips, 0 dark .. 1 as today
  | 'room:fill' | 'room:key' | 'room:rise' | 'room:drape'
  | 'room:spot:1' | 'room:spot:2' | 'room:spot:3';  // rooms ignore the ones they don't use
export interface SceneLighting { setLightLevel(light: RevealLight | WalkLight, level: number): void }
export interface ScreenRect { x: number; y: number; width: number; height: number } // CSS px

// added to SceneApi
/** Loads the room's code and builds it hidden. Nothing on screen changes. */
prepareRoom(room: PlaceId): Promise<void>;
/** Swaps the visible place and compiles it if new. Nothing draws until it resolves. Call only on a black or covered frame. */
showPlace(place: PlaceId): Promise<void>;
/** Where a pickable is on screen, or null. HTML labels sit there. */
screenRect(target: PickTarget): ScreenRect | null;

// paths.ts
// PathDeps.scene: Promise<Pick<SceneApi, 'setCameraPose' | 'prepareRoom' | 'showPlace'> & SceneLighting>
// PathDeps, new:  onBeat?: (id: PathId, label: string, skipped: boolean) => void;
// PathApi, new:   back(from: RoomId): Promise<void>;   // room to court, under 1 s

// events.ts
'walkin:beat': { room: RoomId; beat: string; skipped: boolean };
```

**scene-dev:**
- `hall.ts`: the three methods and the `WalkLight` levels.
- `arena.ts`: `tunnel` drives the strips and the corridor glow. Strips light from the mouth inward. The glow at the far end returns only above 0.95, so the walk-in stops at 0.95 and the end stays dark. At 1 the court looks exactly as it does now.
- `rooms/projects.ts`: loaded with a dynamic `import()`, so rooms stop growing the main 3D chunk. Greybox blocks at real scale, in the hall's own coordinates (origin stays at x = -80, `layout.ts:9`):

| Part | Size and place (m) |
| --- | --- |
| Hall | 14 wide, 36 long (z 18 to -18), 12 high |
| Columns | 5 pairs at x = +-5, z = 12, 6, 0, -6, -12 |
| Banners | 3 pairs at x = +-3.6, z = 6, -3, -12, 1.8 wide, hanging from y 9.5 to 5.5 |
| Carpet | 3.2 wide, full length |
| Frames | z = -17.4, centres 3.3 apart, sides 2.4 x 3.4, centre 2.8 x 4.0 |

- `layout.ts`: this hall gets its own size. `ROOM_SIZE` (line 22) stays, because other rooms use it. Frame order becomes Data, Real Consumers, Software (question 2).
- With every `room:*` level at 0, the room must render fully black.

---

## M4-1 Greybox walk-in (camera-dev)

### Beats: 8.7 s as built (planned 8.6 s; final values in `WALK_TUNING`)
| Label | Start to end (s) | Camera | Light |
| --- | --- | --- | --- |
| `turn` | 0.0 to 1.2 | Swings from the court view to the tunnel mouth, `power2.inOut`. Starts drifting forward at 0.4 | House, crowd, jumbotron and the other signs fall to 0.2, `sine.inOut`. The red portal stays lit, its strips go dark |
| `pull` | 1.2 to 3.3 | Flies to the mouth, slow then faster. The hoop passes on the left. Lens 75 to 55 degrees | Everything except the red portal falls from 0.2 to 0 |
| `tunnel` | 3.3 to 4.1 | Straight down the corridor, still speeding up | `tunnel` 0 to 0.95, just ahead of the camera. The portal goes to 0 by 4.1 |
| `hold` | 4.1 to 4.6 | Unseen, still moving. The place swaps at 4.35 | Everything at 0: black |
| `hit` | 4.6 to 5.6 | Bursts into the hall, looking up at the vault | `room:key` 0 to 1 in 0.25 s, `expo.out`. Then `room:rise` (gold up the columns) and `room:drape` (banners unfurl). `room:fill` to 0.6 by 6.2 |
| `glide` | 5.6 to 7.4 | Slows down the carpet. Eyes settle on the frames | Left frame at 6.1, right frame at 6.7 |
| `crown` | 7.4 to 8.6 | Settles at 8.4, then still | Centre frame, last and brightest. `room:fill` 0.6 to 1 by 8.4 |
| `end` | 8.6 | Standing visitor view | Bright and warm |

### Starting camera keys
- **Court:** x goes 0 to -30 in one tween, 0.5 to 4.5 s, `sine.in`. z goes 8.8 to -6, 0.4 to 3.2 s, `power1.inOut`. The look target is the tunnel mouth, then a point 15 m past the corridor.
- **Hall (local):** z goes 17 to 0.6 in one tween, 4.35 to 8.4 s, `power2.out`. The look height falls from 6 to 3.4 by 7.0 s. Lens 62 degrees.
- **End pose:** position (0, 1.6, 0.6), target (0, 3.4, -17.4), 62 degrees. camera-dev sends the final numbers to scene-dev for `END_FRAMES.projects` (`rig.ts:20`); `poses.test.ts` keeps the two equal.

### How the seam is hidden
- The court and the hall are both built, but only one is ever drawn. The hall stays where it is.
- The camera leaves through the corridor's far end, which can't be seen from behind (`arena.ts:240`, back faces only). Beyond it is black.
- The swap happens in that black. Both sides move at about 12 m/s (11.8 out, 12.1 in), so it feels like one move. Camera damping snaps at the swap.
- After the swap, the court's levels go back to 1 off screen, so the court is lit when the visitor returns.

### Cases to cover
- **Still loading:** the lead calls `prepareRoom('projects')` at the first idle moment on the court. If the room isn't ready at 4.35 s, the walk-in waits in black and then continues. The 8.6 s excludes that wait. If loading fails, retry once, then use the existing simple-mode fallback.
- **Skip:** any input jumps to `end`. If the room isn't ready, the screen goes black until it is. A press on a visible control also does that control's job, as in M3-W2.
- **Interrupted** (browser back, or Motion turned off): the run stops and every court level returns to 1.
- **Back to court, 0.9 s:** the room dims while the camera backs up 1.5 m (0.35 s), black swap, then the court lights rise as the camera eases into its end pose. The URL and buttons change at once. If the visitor deep-linked in, the court may still need compiling, so the black can last longer.
- **Deep links** (`/projects`, categories, exhibits): straight to the lit room, no walk-in.
- **Simple mode:** no canvas, same content and URL.
- **Reduced motion with Motion turned on:** same labels in 2.4 s. The camera never moves on screen. The court fades out and the room's lights rise in order.
- **Phone, 390x844:** at `pull` the tunnel mouth is inside the middle half of the screen, though it starts out of frame. At `end` all three frames fit fully.

### Values Darian can change, one per note
All live in `WALK_TUNING` in `src/paths/tuning.ts`: each beat's start time, `turn.duration`, `pull.ease`, `pull.lens`, `tunnel.lead`, `hold.duration`, `hit.lookHeight`, `glide.ease`, `crown.duration`, `end.position`, `end.target`, `end.lens`, each light cue's time, length and ease, and `back.duration`.

### Lead, `src/main.ts`
- `endTimelines` (line 38) plays the walk-in for `projects`. Other rooms still end at once until M5.
- While it plays, `showPlace` (line 67) leaves the place and camera to the paths, as it does in the reveal.
- Reuse the intro's skip and ownership code (lines 290-396). Load `src/paths` on the court too; today only the front door does (line 431).
- Leaving the room for the court plays `back`. Forward `onBeat` to the bus. `__hall.seek(label, 'projects')` works for every label.

---

## M4-2 Dress and light (scene-dev)
- **Set:** fluted deep-red columns with gold bases and capitals, gold arches under a vault, a red carpet with gold edges, a polished floor, six red banners, and three gold frames with cream faces.
- **Brighter than the mockup:** its near-black walls and vault become warm stone, lit from below. Red stays on the columns, banners and carpet.
- **Lights:** one key spot with shadows, one soft sky-and-floor fill, one red rim. Column uplights, frame pools and light cones are shader effects, not lights. No flat ambient-only light.
- **No lettering in the 3D scene.** Banners carry a gold border and a plain basketball outline. There are always six, not tied to exhibits. Frame faces carry a border only. Titles are HTML (M4-3).
- **Entrances:** banners unroll from the top. Nothing scales up from 0.
- **All values in one `WALK_LOOK` object.** 0 asset bytes, everything procedural.

**Brightness targets.** Measured on the canvas alone, 0 to 255, medium tier, both sizes. These are starting values; Darian's eye decides.

| Where | Target |
| --- | --- |
| `hold`, whole frame | average 3 or less, no pixel above 8 |
| `end`, whole frame | average 60 to 110, and at least 1.5x mockup A's room (`artifacts/style-mockups/src/room-A-desktop.png`, same script) |
| `end`, near-black pixels (under 16) | 10% or less |
| `end`, blown-out pixels (over 250) | 3% or less |
| `end`, frame faces | average 150 or more, centre at least 10% above the sides |
| `end`, low tier against high | within 20% |

Starting lights: key 900 at (0, 11, 2), fill 0.9, renderer exposure unchanged.

---

## M4-3 Royal HTML (ui-dev)
Applies only under `body[data-room='projects']`, in motion and simple mode. The prerendered pages already carry that attribute (`scripts/prerender.ts:61`).

- **New `src/ui/rooms/projects.css`:** panel with scooped gold corners, dark red buttons with a gold rim, headings, list plaques. `--room-field` and `--room-accent` still come from the palettes.

| Pair (computed) | Contrast |
| --- | --- |
| Pale gold `#FFE9B0` on panel `#3A050B` | 14.5 |
| Title gold `#FFDD8E` on panel | 13.3 |
| Gold `#E2B04A` on panel | 8.7 |
| Pale gold on button red `#7A0C18` / highlight `#A3182A` | 9.3 / 6.4 |
| Gold on highlight `#A3182A` | 3.9, not allowed for text |

- **Status chips stay as they are** (ADR-002: no gold chips, no pills), unlike the mockup.
- **Titles over the 3D room:** at `end`, a visible "Walk of Fame" heading and one label under each frame. Labels link to `/projects/data`, `/projects/real-consumers` and `/projects/software`, with names read from the page's own "Frames" list. Each sits on a solid plaque, never straight on the canvas. The lead passes positions from `screenRect` to a new `ui.placeFrameLabels(rects | null)`, on entry and on resize. Tab order runs left to right.
- **During the walk-in:** Back to court and the menu are hidden. "Skip", named "Skip to the Walk of Fame", shows where the front door's does. Motion and Sound stay. Keyboard focus goes to Skip, then to the first frame label at `end`.
- **Faint titles, all 12 pages** (6 project, 3 category, 3 work). The measured colour is the letters' outline (`hall.css:209-216`), not the text. Computed on the panel, crimson is 2.1 and violet 1.8. Royal drops the outline. Work pages use the room accent for it (6.9).
- **Also:** reserve the menu button's width, which fixes the desktop `/work` layout shift (0.081).

## M4-4 Desktop court button row (ui-dev)
- **When:** at least 1024 px wide and 600 px tall. Anything smaller, phones included, is unchanged.
- **Layout from mockup B:** one row along the bottom, equal widths, 8 px gaps: Walk of Fame, Locker room, Film room, Rafters, Shoot-around, Press room. The existing second line ("Projects" and so on) shows. That is also the page order, so Tab goes left to right.
- **Unchanged:** colours, lettering, arrows on the buttons, arrow keys, the hint. No slanted shapes, no enlarged first button, no "Hall of Fame" title.
- CSS only, in `src/ui/hall.css`.

## M4-5 Sound (ui-dev)
- **Made in code** in a new `src/audio/walkSounds.ts`, $0, no files, driven by `walkin:beat`.

| Beat | Sound |
| --- | --- |
| `turn` | crowd murmur falls away |
| `pull` | low rumble starts |
| `tunnel` | footsteps, quicker each time |
| `hold` | near silence; a soft rumble if still loading |
| `hit` | one deep boom |
| `glide`, `crown` | a boom per frame, then a brass-like swell that fades within 1.5 s |

- A skip fades everything in 0.1 s. The site still starts muted at the current volume.
- Also fix: sound must start when switching from simple mode to motion with Sound on (PROGRESS, 2026-12-25).

## M4-6 Reusable pattern (camera-dev)
Extract `src/paths/_template.ts` after the look is approved, with the Walk of Fame rebuilt on it and no change in its timing.
- **`approach(room, timing)`**: turn, pull, tunnel and hold for any of the four tunnels, including the Film room's, behind the camera.
- **`buildWalkIn({ room, timing, shots, cues })`**: labels, the swap, skip, reduced motion and `back`.
- A room supplies only its shots, light cues and numbers.
- **For M5:** the approach alone takes 4.6 s here, and the PRD gives other rooms 4 s in total. M5 needs a faster approach or a new limit.

---

## Files per owner
| Owner | Files |
| --- | --- |
| lead | `src/types/{scene,paths,events}.ts`, `src/main.ts`, `public/fonts/` (font and licence), `index.html` (favicon) |
| scene-dev | `src/scene/{hall,arena,layout,rig,revealNodes}.ts`, `src/scene/rooms/{common,projects}.ts`, new `src/scene/walkLook.ts`, `tests/scene/` |
| camera-dev | `src/paths/{index,director,track,tuning,poses,harness}.ts`, new `src/paths/{projects,_template}.ts`, `tests/paths/` |
| ui-dev | `src/ui/{hall.css,index,panel,skip,jumbotron}.ts`, new `src/ui/{frameLabels.ts,rooms/projects.css}`, `src/audio/`, `tests/ui/` |
| content-dev | `src/data/palettes.ts`: `projects.fogDensity` 0.015 to 0.008, only if scene-dev asks |
| test-runner | `tests/e2e/`, `artifacts/m4-*/` |

Nobody edits another owner's files. No new dependencies.

## Budgets
| What | Now | Limit for M4 |
| --- | --- | --- |
| Main 3D chunk (gzip) | 241.4 KB, +6.65 of its old 8 KB | +2 KB, for M4-0 only |
| Walk of Fame chunk (new) | none | 10 KB |
| Paths chunk | 30.5 KB | +4 KB |
| Entry JS / CSS | 14.2 / 3.7 KB | +2.5 / +3 KB |
| JS before the shot | 40.4 KB | 200 KB, unchanged |
| Room assets | 0 | font 40 KB or less, nothing else |
| Draw calls, room: low / medium / high | none | 40 / 55 / 70 |
| Triangles, room: low / medium / high | none | 50k / 80k / 120k |

**Why separate limits:** the court and the room are never drawn together, so the room doesn't add to the court's 50 of 60 calls on low. The room's code loads on the court, not with the front door, so it gets its own chunk limit. The low limit is below 60 because light cones cost phones more than draw calls show.

## Acceptance checks
1. [ ] Labels are `turn, pull, tunnel, hold, hit, glide, crown, end`, and `end` is under 9 s (unit).
2. [ ] Contact sheets show every label at 1280x800 and 390x844, medium tier, plus `end` on low and high.
3. [ ] The camera stays 0.3 m clear of hoops, stands, portal, columns and walls. The corridor's end is the only thing it passes through. Turning stays under 150 degrees a second (unit; add the stands to `clearance.test.ts`).
4. [ ] The place swaps only when every light level is 0. Speed before and after differs by 15% or less (unit).
5. [ ] A pointer, key or wheel press in any beat shows the room's `end` within 1 s when the room is ready, and never opens anything by accident (e2e).
6. [ ] With the room's chunk delayed 3 s, the screen stays black, then the walk-in finishes. A skip during the wait also lands on `end` (e2e).
7. [ ] Back to court takes under 1 s after a walk-in and ends on the exact court pose with all lights at 1. The court matches its look before M4 (unit, capture).
8. [ ] The three deep-link types open lit with no walk-in. Browser back during a walk-in returns to a lit court (e2e).
9. [ ] Reduced motion never moves the camera on screen. Simple mode has no canvas and the same content (unit, e2e).
10. [ ] Every brightness target is met (script output in the report).
11. [ ] No text in the 3D room. The heading and three labels are HTML, inside the screen, not overlapping any control, and at least 44 px tall at both sizes (e2e, reviewer).
12. [ ] Accessibility is 100 on the 12 pages in motion mode and on the Walk of Fame pages in simple mode. Every Royal text pair is 4.5 or more.
13. [ ] Desktop court: six buttons in one bottom row, no overlap, Tab goes left to right, arrow keys still travel. At 390x844 button positions match the current build (e2e).
14. [ ] Sound: nothing plays while muted, each beat plays once, and a skip is silent within 0.2 s (unit).
15. [ ] Sizes, draw calls and triangles are within the table. No console errors on WebGPU or WebGL 2.

## Tests per task
Each task runs lint, typecheck, unit tests and the build, then only the browser tests for what changed, one look at captures and one review.

| Task | Browser checks |
| --- | --- |
| M4-0 | Court capture, before and after |
| M4-1 | Checks 2, 5 to 9 |
| M4-2 | Captures, checks 10 and 15 |
| M4-3 | Checks 11 and 12 |
| M4-4 | `court-nav.spec.ts` |
| M4-5, M4-6 | None. M4-6: unit tests show identical poses |

These existing tests encode the old behaviour and must be updated: `labels.test.ts:32-37`, `layout.test.ts:43`, and `court-nav.spec.ts:66-74` on desktop. The full e2e run happens once, before the gate. Frame rates and stutter wait for M6.

## Out of scope
- Other rooms, the court's look, its lettering and phone layout.
- Shifting the 3D view when a panel opens. On desktop it covers the right frame, as today.
- A shorter walk-in on repeat visits: FR-12 plays it every time, and any input skips it.
- Real crests or logos, Blender models, sampled sounds.
- The `hall-director` skill: the lead writes it after this room is approved.

## Amendments after the greybox (Darian 2026-12-26)
- **Frames are revealed, not found lit.** They stay dark after `hit` until their own light comes on, so the hall opens first and the frames come last.
- **The black is shorter.** From the last visible tunnel light to the first light in the hall: 0.5 s or less.
- **Phone:** a walk down the carpet. At least two banner pairs clearly pass left and right on a 390x844 screen before the camera settles on the frames. Banners may hang closer to the carpet at every size.
- **Banners are not clickable.** Only the three frames are.
- Total stays under 9 s. The desktop end pose stays.
- **Flags carry the project titles** (Darian: "put the 6 project names, even placeholder is fine for now"). Titles come from the exhibits data (`room: 'projects'`, first six, in order), one per flag, in Texturina. They are decoration: not clickable, and the same titles are HTML in the page. This replaces "no lettering in the 3D scene" and check 11 for the flags only; frame faces stay blank.
- **Less darkness, more walking** (Darian, round 2 go-ahead): the tunnel gets visible deep red walls in M4-2, so it doesn't read as part of the black. The black itself measures 0.32 s, and 0.43 s on a first visit at 4x CPU slowdown.
- **While a frame is unlit** it shows a faint gold edge, never a black hole. The centre frame ends clearly brighter than the sides.

- **Icons inside the frames, names below** (Darian, second look): each certificate face carries one engraved icon (people, chart, code brackets), and the name sits on a red and gold plaque under the frame. Frame and plaque are one HTML link. This replaces the short-lived version with names inside the frames.

## Questions for Darian
1. **Lettering for this room?** Mockup A used Grenze Gotisch for titles, which can look medieval and is slower to read, and Texturina for buttons and text. **Recommendation:** Texturina for all of it. It keeps the royal feel, reads more easily and is one font file. See ADR-004.
2. **Which frame gets the centre, the last and brightest light?** Mockup A has Real Consumers there, but that frame is empty until a project has real users, so the big moment would open an empty page. **Lead's recommendation:** Data in the centre for now, because it already has a live project; Real Consumers takes the centre once it has real users. It is a one-line change either way.
