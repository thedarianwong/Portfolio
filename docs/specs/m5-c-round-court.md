# M5-C: Round court (a bowl with four tunnels, and a visitor who turns between them)

**Owners:** lead, scene-dev, camera-dev, ui-dev, test-runner   **Branch:** `feature/m5-c`, cut once M5-A is merged, lanes cut from it, one PR   **Status:** approved by Darian 2026-12-27, with the additions at the end

## Goal
Make the arena a round bowl with its tunnels under the seats, and let the visitor stand at centre court, look around and walk into the tunnel they face. PRD: Storyboards 1 to 3, Experience map, Leaving any room. Darian agreed the concept, the 45 degree layout and Blender for the dressing step (2026-12-27).

**Covers:** FR-6 to FR-13, FR-16, FR-17, FR-22, FR-26. **Replaces** the travel-by-swipe parts of M3-N and the court end frame of M3-L.

## 1. Arena (metres; origin is the centre spot, forward is -z, y is up)
**Circle, not oval.** An oval that hugs the floor meets a 45 degree line about 17 degrees off square, so its tunnels would look skewed. On a circle all four tunnels are alike and one approach fits them all. The cost is about 10 m of dark floor beside each sideline, crossed by the walkways.

| Part | Numbers |
| --- | --- |
| Floor and hoops | Same size and parts as today, **turned a quarter**: the hoops, now at the visitor's left and right (x = ±12.42), move to z = ±12.42. Floor 15 wide, 28 long |
| Standing spot | (0, 1.6, 2.0), just behind the centre circle (radius 1.8). One spot for every view and both screen sizes |
| Ball | Moves from the centre spot to the top of the key, (0, 0.12, -6.8), so it isn't under the visitor's feet |
| Lower bowl | Front wall at radius 17.5, 1.0 high. 8 rows, 0.75 deep, 0.42 rise, to radius 23.5, height 4.4 |
| Upper bowl | Wall from 4.4 to 6.5 at radius 24. 8 rows, 0.8 deep, 0.7 rise, to radius 30.4, height 12.1. Dark above |
| Ribbons, truss | Ribbons at radius 23.9, heights 5.4 and 6.4. Truss ring at radius 14, height 12: 12 lamp clusters, 3 per quarter. Banks 1 to 4 are front left, front right, back right, back left |
| Jumbotron | 6.4 wide, 3.0 high, 2.4 deep (today 5 x 2.4 x 2.4), centre (0, 6.1, -14.3): above and behind the front backboard, 0.7 clear of it |
| Jerseys | Same size, spacing and height (9.0), rows at z = -11.3 and -12.9, beams with them |

| Tunnel pair, 45 degrees from where the visitor stands | Mouth centre (x, z) | Heading | Distance |
| --- | --- | --- | --- |
| Front: Walk of Fame left, Locker room right | (∓13.33, -11.33) | ∓45 | 18.9 |
| Back: Press room left, Film room right | (∓11.33, 13.33) | ∓135 | 16.0 |
- **Portal:** as today (opening 4 x 3.2, corridor 8 deep). It sits 4.6 degrees off square to the bowl wall, which the 0.8 deep frame hides.
- **Under the seats:** rows below 3.9 m stop 11.5 degrees either side of the mouth, seen from the bowl's centre; higher rows run on over the tunnel. Dark panels fill the gap beside the frame.
- **Label:** 3.8 x 0.75, centre 3.9 high, above every mouth, with the room's name painted on it, from `ROOM_NAMES`, the page's own source.
- **Walkway:** 4.8 wide, from the mouth to 10 m from the centre, in the floor's material, so its overlap with the court can't be seen.
- **Clearances:** floor corner to front wall 1.6, hoop pole to front wall 2.6, frame to floor 3.6 (front pair) and 1.6 (back pair).
- The numbers live in one new pure file, `src/scene/courtLayout.ts`, read by `arena.ts`, `lighting.ts` and the tests.

## 2. Views and stops
**Five stops on both screen sizes,** in ring order: Press, Walk of Fame, **hoop (the first view)**, Locker, Film, then Press again. The hoop looks at (0, 5.2, -15), 12 degrees up, lens 75 as today. A tunnel stop looks at its mouth centre at height 2.6, 3 to 4 degrees up, lens 52.

**What the first view shows** (calculated; captures confirm). Clear of controls means y from 68 to 696 on desktop, 68 to 700 on a phone.

| Object | Elevation from the eye | 1280x800, y px | 390x844, y px |
| --- | --- | --- | --- |
| Jerseys, both rows | 24 to 31.5 | 215 to 289 | 227 to 305 |
| Jumbotron | 11 to 22 | 311 to 407, 212 wide | 328 to 429, 224 wide |
| Upper crowd, either side of the jumbotron | 11 to 19 | 331 to 412 | 350 to 434 |
| Front backboard, 65 to 69 px wide (rim at 6) | 5 to 9 | 428 to 467 (rim 457) | 452 to 493 (rim 482) |
| Lower crowd, either side of the hoop | -2 to 8 | 434 to 528 | 458 to 557 |
| Tunnel labels | 7 | 405 to 435; x 12 to 220 and 1060 to 1268 | Out of view |
| Ball | -10 | 606 | 639 |
- **So the lens stays at 75.** A bigger jumbotron moved forward does the work: hung over the centre spot it would be out of frame.
- **Desktop limit:** at exactly 1280x800 both labels are whole, but the outer 14% of each mouth at floor level, and its outer pillar, are cut off. From a 1.7 to 1 window (16:9 included) both openings are whole.
- **Back pair:** behind each shoulder and 3 m nearer, so about 18% bigger when faced. Tunnels are an even 90 degrees apart; the hoop splits the front gap in half. Opposite tunnels are 180 apart.
- **Faced on a phone:** portal 220 px wide (front) or 259 (back), label 176 or 207 px, letters at least 12 px high.
- **What tells a phone visitor there is more:** look buttons at both edges, the hint "Swipe to look around", and the room buttons, where the faced tunnel's is highlighted.

**Turning** reuses `roomStops`, `turnTo` and `roomTurn`. What must be generalised:
- `turn.ts` always passes the middle and never wraps. It needs a direction, so three quick swipes right keep going right.
- `roomTurn.ts` stops at the ends. The court wraps, and neither look button is ever disabled.
- `main.ts` knows stops only inside a room (`labelledRoom`, `facing`, `stopsIn`, resize). The court becomes a place with stops too.
- Speed stays at 75 degrees a second: 0.6 s for 45 degrees, 1.2 s for 90, peak about 118. The Locker room's turn doesn't change.

**Rafters and shoot-around:** until batch B, their buttons, or a tap on a jersey or the ball in the first view. **Swipe up belongs to batch B:** the first view already shows the jerseys, and looking up has no payoff until the retirement beat exists. A stop can be added then without a contract change.

## 3. Front door and reveal
- The shot and the follow-through on the door don't change. **The rest of the intro moves 6.8 m towards the front hoop with the ball:** drop, landing, backpedal, look-up and lens keep today's distances and times. The visitor lands at the top of the key and backpedals to centre court, facing the hoop they just scored on.
- Beats, light order, flicker and 3.0 s stay. Only the last look differs: it settles 12 degrees up instead of 20. House sections and tunnel signs now come on in the same clockwise order, front left first.
- The other standing poses move by the same 6.8 m: Rafters (0, 1.6, -2.8) to (0, 9, -12.8); shoot-around (-5, 1.6, -1.3) to (0, 0.5, -6.8).

## 4. The approach (`_template.ts`, `WALK_ROUTES`)
- **Route:** a straight line from the standing spot down the tunnel. `WALK_ROUTES` keeps `mouth` and `heading`; `bend` and the curve go. So does the rounding to whole axes, which breaks at 45 degrees.
- **Beats, lengths and lights don't change,** whatever the visitor faces: 8.8, 8.7 and 8.7 s. Top speeds are 10.8 to 12.2 m/s (limit 15).
- **One timing change:** the way to the Walk of Fame is shorter, so its feet start at 0.8 s, not 0.2. Otherwise a phone would enter the hall about a quarter faster than it left the court (`walk.test.ts` 112 allows 15%).
- **From any facing:** it starts from the pose the visitor is in, or the live one if a turn is running. Only the head's swing differs. Up to 50 degrees: the room's own `turn` length and ease. More: `sine.inOut` over the longer of the `turn` beat and angle / 90 seconds, so at most 2.0 s and 141 degrees a second.
- The feet don't wait for a far turn, which ends at least 0.7 s before the mouth. It goes the short way; an exact 180 goes past the front hoop.
- **Back** lands on the stop facing the tunnel the visitor came out of. The 1.25 m arrival step follows that direction instead of always north.

**Proof that each room's own part is identical**
1. First commit, before any change: camera-dev records the Locker and Film rooms (wide, tall, reduced, back) into a new `tests/paths/rooms.recorded.json`, in the format of `walk-of-fame.recorded.json`.
2. `walk-of-fame.recorded.json` is **not edited or re-recorded**. Walk-ins are compared from `swapAt` to `end`, back from 0 to its swap. Labels, `swapAt` and `blackUntil` must match in full.
3. The court half of the old recording is no longer compared. New geometry tests replace it.

## 5. Input
| Input | On the court |
| --- | --- |
| Swipe left or right; mouse drag of 48 px or more, any length of time | Turns one stop. The finger drags the view, as in the Locker room: a left swipe looks right. The court's old direction flips |
| ArrowLeft, ArrowRight, "Look left", "Look right" | Turn one stop, wrapping |
| Swipe up or down, ArrowUp, ArrowDown | Nothing |
| Tap or click on a mouth, frame or label; any room button | Walks in or goes there, whichever way the visitor faces |
| Tab onto a room button | A tunnel's button turns to it; Rafters and Shoot-around turn to the hoop. Focus from a press doesn't turn |
| Back to court, browser back, leaving mid walk-in | Court lit, facing that room's tunnel; the hoop after Rafters or Shoot-around |
| After the reveal, a skip, or a `/court` link | The hoop |
| Room links, simple mode | Unchanged: no walk-in; same pages, no canvas |
| Reduced motion with Motion on | Turns cut, and the 2.4 s walk-ins hold the view the visitor had |
- **Swiping no longer travels.** `courtNav.ts` loses `COURT_DIRECTIONS`, `COURT_KEYS`, its swipe and its key handler. It keeps the button layout, arming and the hint, and gains the highlight, the Tab rule and a screen reader status ("Facing the Locker room").
- **Hint:** "Swipe to look around", or "Drag or use the arrow keys to look around" with a mouse. Gone after the first turn or trip, or 5 s.
- **Phone buttons:** two rows of three along the bottom, no arrows, because left and right stop being true once the visitor turns. Desktop keeps its row.
- **Look buttons:** at mid height on a phone; just above the button row on desktop, or they would cover the tunnel labels.
- A press during a turn moves the goal on. A room picked during a turn takes over from the live angle; today `main.ts` would jump to the stop first.

## 6. Contracts (lead, `src/types/`)
```ts
// scene.ts, SceneDeps: the names painted over the tunnels
roomNames: Readonly<Record<RoomId, string>>;
// scene.ts, RoomStop.id: an exhibit id; on the court a RoomId; null is the middle, or the hoop.
// roomStops('court') is press, projects, null, work, research, for every screen shape.
// paths.ts, PathApi. `from`: where the visitor stands (left out: endPose('reveal')); a running turn's live pose wins.
play(id: PathId, from?: CameraPose): Promise<void>;
/** `way`: 1 right, -1 left, 'short' the shorter way. Left out: past the middle, never the door, as today. */
turnTo(to: CameraPose, from: CameraPose, way?: -1 | 1 | 'short'): Promise<void>;
/** `to`: the court pose to land on. Left out: endPose('reveal'). */
back(from: RoomId, pose?: CameraPose, to?: CameraPose): Promise<void>;
// roomView.ts, RoomTurnView: the last stop leads to the first
wraps?: boolean;
```

| Owner | Files |
| --- | --- |
| lead | `src/types/{scene,paths,roomView}.ts`, `src/main.ts`, `package.json`, docs below |
| scene-dev | `src/scene/{arena,layout,lighting,look,rig,hall,reveal,revealNodes}.ts`, new `{courtLayout,courtView,courtPaint}.ts`, `tests/scene/`; dressing: `public/assets/court/` |
| camera-dev | `src/paths/{_template,tuning,poses,reveal,frontdoor,turn,index,harness}.ts`, `tests/paths/` |
| ui-dev | `src/ui/{courtNav,jumbotron,roomTurn,index}.ts`, `hall.css`, `src/input/courtSwipe.ts`, `tests/ui/` |
| test-runner | `tests/e2e/`, `artifacts/m5-c/` |

No lane touches `src/scene/rooms/`, `src/paths/{projects,work,research}.ts`, `src/shot/`, `src/audio/`, `src/data/` or `content/`.
**Docs (lead):** PRD lines 45 to 59 (map), 94 (ball at the top of the key), 437 (Blender for the court moves from M6 to M5-C); BUILD_PLAN 103 to 106 and 192; ADR-002 line 141 (one atlas **plus one light map**); ADR-003 lines 43 to 46 (crowd caps below).

## Build order
1. **Contracts and `main.ts`** (lead), after camera-dev's recordings are committed.
2. **Rough, three lanes:** scene-dev (bowl, portals, labels, jumbotron, crowd, lights), camera-dev (poses, intro, approach, turn, back), ui-dev (swipe, buttons, hint). Plain shapes, no Blender.
3. **Merge and captures. Stop: Darian's notes, on the phone.**
4. **Dressing.** First, Darian installs Blender 5.1+ and its add-on (BUILD_PLAN line 106, `docs/install-skills.md`). Then models, light, floor. A still picture for the far stands is optional and needs Darian to supply or approve it.
5. **Checks, one look at captures, one review, one PR.**

| # | Blender model, most gain first | Triangles | File |
| --- | --- | --- | --- |
| 1 | Tunnel portal and label housing, used 4 times; the camera goes through it. The name is still painted in code | 4k | 60 KB |
| 2 | Hoop, used twice; the first thing seen | 5k | 70 KB |
| 3 | Half the bowl with seats, rails and stairs, mirrored | 8k | 120 KB |
| 4 | Jumbotron and its hanging frame | 4k | 50 KB |
| 5, 6 | Jersey with folds; ball | 1k each | 20 KB each |
- **Textures:** one 1024 px colour atlas and one 1024 px light map for all six, 250 KB each at most. Total 900 KB or less (room limit 1.5 MB). The light is baked as a full house, then dimmed by the existing house levels, so the reveal still works.
- **Export:** Blender to GLB, then gltf-transform (meshopt, KTX2) into `public/assets/court/`. Needs the lead: the gltf-transform dev dependency, and a folder for `.blend` sources that isn't published. Measure the KTX2 decoder first; if it costs more than it saves, use WebP.
- **Never holds the door:** a model replaces its coded shape only while the court is covered. Late or failed, the coded shape stays for that visit.

## Budgets
| | Low (phones) | Medium | High |
| --- | --- | --- | --- |
| Today, draw calls / triangles | 50 / 4.6k | not measured | 66 / 25k |
| Rough, limit | 54 / 25k | 62 / 32k | 70 / 40k |
| Dressed, limit | 58 / 75k | 66 / 90k | 74 / 120k |
| Crowd: figures / phone lights | 800 / 600 | 1,200 / 900 | 2,000 / 1,400 |
- **Crowd:** today phones draw only the crowd's phone lights, and no tier draws more than 220 figures. A full ring would look empty. Figures become flat cut-outs of 8 triangles facing the centre, still one draw call.
- **Size limits (gzip):** main 3D chunk 249.6 KB (as Vite reports it after M5-A) + 3 KB; model loader in its own chunk, 25 KB; paths +1 KB; entry JS +1 KB.

## Acceptance checks (the rough version must pass 1 to 10 and 12)
1. [ ] Every number in section 1 holds, and no two solids overlap (unit).
2. [ ] First view, both sizes: jerseys, jumbotron, backboard, rim, ball and both crowd tiers are in frame and clear of every control. On desktop, both front labels are whole (unit, captures).
3. [ ] Each tunnel stop, both sizes: mouth centred, whole portal and label in frame, label letters at least 12 px high at 390x844 and equal to the page's words (unit, reviewer).
4. [ ] Five turns either way return to the start, and quick presses never reverse. Turns stay under 150 degrees a second. `turn.test.ts` passes unedited (unit).
5. [ ] Reveal: today's labels, times and light order; lands on the first view; ball match within 15% at the crossfade; clear of the front hoop (unit).
6. [ ] The recorded comparisons in section 4 pass, with `walk-of-fame.recorded.json` unedited (unit).
7. [ ] Each tunnel from all five stops and from mid-turn: under 150 degrees a second, 15 m/s or less, only speeding up, 0.3 m clear of everything, straight down the corridor on `tunnel`, black from `hold` (unit).
8. [ ] Every row of the input table. A tap on a tunnel always enters; a swipe or drag never does; an edge swipe does nothing (unit; one browser run per size).
9. [ ] Resize or rotation keeps the faced stop. Skip and browser back work in every beat (unit, browser).
10. [ ] Contact sheets, 1280x800 and 390x844: reveal beats `dark` to `end`; all five stops; `turn`, `pull` and `tunnel` of three walk-ins, from the hoop and from the opposite tunnel; back.
11. [ ] Calls, triangles and sizes within budget at every stop. No console errors on WebGPU or `forceWebGL=1`, headless.
12. [ ] Simple mode is unchanged. Room buttons are at least 44 px, don't overlap, and work by keyboard.
13. [ ] Darian, on the phone: finds all four tunnels without help, and the arena reads as a real bowl.

**Tests that encode the old behaviour**
- Paths: `approach.test.ts` (31-58 split; `HEADING`, `mouthOf`), `solids.ts` (turned boxes, ring walls), `clearance.test.ts` 142-152, `endframe.test.ts` (all), `walk.test.ts` 135-149, 190 and 251-265, `rooms.test.ts` 121.
- Scene: `look-court.test.ts` (caps, overdraw poses, "low draws points only"), `look.test.ts` 42, `hall-m5.test.ts` 91.
- UI: `courtNav.test.ts` 74-80, 134-253; `courtSwipe.test.ts` and `roomView.test.ts` gain mouse and wrap cases. E2e: `court-nav.spec.ts` 62-123 and 152-168; `m3l-*` captures.

## Out of scope
Press room, rafters retirement, shoot-around and swipe up (batch B). The shot. Anything inside a room. A view that follows the finger, tilt, free walking. New button style or fonts (M6). AI video. Crowd sound.

## Risks
- **Flat or empty stands:** the bowl is farther away than today's walls. If it reads empty, add phone lights before geometry.
- **Beams and glow** were tuned for one view and now face five. Overdraw is checked at every stop.
- **Far turns while walking** (a button for the opposite tunnel) may feel odd. Fallback: start the feet later, within the 15 m/s limit.
- **Speed on a real phone** isn't measured. Cut order: beams, figures, then light map size.

## Open questions for Darian
1. The ball moves from centre court to the top of the key, because you now stand at centre court. Shoot-around would start there in batch B. **Recommended: yes.**
2. In a 1280x800 window, the outer edge of the two front tunnels is cut off; in wider windows it isn't. Keep exactly 45 degrees, or bring the front pair in to 42? **Recommended: keep 45.**
3. On phones, the six room buttons become two rows of three at the bottom, since "left" and "right" change as you turn. **Recommended: yes, and restyle them in M6.**

## Darian's answers and additions (2026-12-27). These win over anything above that disagrees.
**Approved:** ball at the top of the key; exactly 45 degrees, cropping included ("that's the whole purpose of swiping and arrows").
1. **Phone room buttons: a dropdown at the top**, not two rows of three. Reuse the menu that rooms already have at the top centre; on the court it reads "Rooms" and lists all six. The bottom of the screen stays clear, so more of the court shows. Desktop keeps its button row. The faced tunnel is marked in the menu.
2. **Jumbotron carries Darian's name:** DARIAN WONG in big lit letters, readable in the first view on a phone (about 224 px wide), from the page's own name, which is also its HTML heading. It lights on the reveal's `jumbotron` beat. The other faces carry it too, so it is never blank.
3. **Mini map, as in a game:** a small round map at the top right, under Motion and Sound: the circle of the arena, a dot in each tunnel's colour, the hoops, and an arrow at the centre that turns with the visitor's real view, mid-turn included. About 72 px on a phone, 96 on desktop. HTML or SVG, not in the 3D scene. Display only and hidden from screen readers, because the "Facing the ..." status says the same. Hidden in simple mode, in walk-ins and under panels. It must not cover a label, the jumbotron or the menu at either size.
   - **Contract (lead):** `Ui.setHeading(degrees: number | null)`, 0 facing the front hoop, clockwise. `main.ts` feeds it from the camera poses the paths apply, at most once a frame.
   - **Checks:** the arrow matches the pose within 2 degrees at every stop and mid-turn; reduced motion cuts with the view; no layout shift.

Section 5's "Phone buttons" line, acceptance check 12's phone part and the old question 3 are replaced by point 1.

## Notes on the rough version (Darian 2026-12-27). These win over everything above.
Darian's seating plan (artifacts/style-refs/court-corners.png, local) shows the tunnels off the **corners of the court**, further out, in the gaps between the seat sections.
1. **Tunnels go to the corners.** They sit on the diagonals from the centre spot through the corners of the floor (28.2 degrees off the hoop line), not at 45 degrees, and further away.

| Pair | Mouth centre (x, z) | Heading from the visitor | Distance |
| --- | --- | --- | --- |
| Front: Walk of Fame left, Locker room right | (∓9.6, -17.9) | ∓25.8 | 22.1 (was 18.9) |
| Back: Press room left, Film room right | (∓9.6, 17.9) | ∓148.9 | 18.6 (was 16.0) |
   - Portals still face the visitor. The seats open in a straight-sided gap along each tunnel's direction, as in the plan, with the walls of the gap finished, not dark blocks.
   - **The bowl becomes an oval,** longer along the hoop line, as in the plan: the first row about 17.5 m from the centre at the sides and about 21 at the ends. scene-dev sets the final numbers in `courtLayout.ts`; the mouths above are fixed.
   - At 1280x800 both front tunnels now fit whole in the first view.
   - Walk-ins keep their beats and total under 9 s, at 15 m/s or less. Turns between a front and a back tunnel are about 123 degrees, at most 1.7 s.
   - The mini map's dots, bowl and arrow follow the new layout.
2. **Jumbotron higher:** centre at about y 7.0 (was 6.1), jerseys and their beams up with it, everything still clear of the controls at both sizes, with visible space between hoop, jumbotron and jerseys.
3. **Sharp on phones.** All phones run the low tier, which caps the pixel ratio at 1.5: half an iPhone's detail in each direction.
   - Touch screens start at up to 2.5, whatever the tier. The renderer watches its own frame times and steps the resolution down (2.0, 1.5) only if frames stay slow, never up and down in a loop, never during a walk-in or a turn.
   - The tier still decides shadows, bloom and crowd.
4. **Smooth on arrival.** The other rooms are prepared while the visitor stands on the court, which costs 80 to 580 ms hitches in the first 2 s on a throttled phone. Nothing may run for more than 50 ms at a time at 4x CPU slowdown while the visitor can turn, and preparing pauses during a turn.
5. **Speed readout,** debug and preview builds only, with `?fps=1`: frames per second, worst frame in the last 2 s, pixel ratio, tier, backend. Darian reads it out from their phone.

## For the dressing step (Darian 2026-12-27): "like a standard court"
Added to the Blender list, after the portal, hoop, seats and jumbotron:
- **Scorer's table** at half court along one sideline, with chairs, small screens and a lit front panel. **Announcers' table** beside or opposite it, with monitors and headsets.
- **Two team benches** on the same sideline as the scorer's table, one on each side of it, as in Darian's seating plan. Rows of chairs, towels, bottles, a ball rack.
- **Padded hoop stands** and courtside seats, if the budget allows.
- **A fuller jumbotron:** screens on four sides, a ring screen under them, speakers, lights and the hanging frame. DARIAN WONG stays the main face. Lead's idea: the ring screen names the tunnel the visitor faces. Real words only: no made-up scores, stats, sponsors or team names.
- They stand clear of the walk from centre court to every tunnel, and must be seen: check what each of the five stops and each turn shows.
- The model table's budgets grow with them: scene-dev proposes new numbers within 1.5 MB for the whole court.

**Layout approved (Darian 2026-12-27).** The corner tunnels, oval stands and jumbotron height stay; dressing changes looks, not positions. How the pieces meet:
- Models are GLB files in `public/assets/court/` with vertex colours and baked occlusion, no textures; materials `vc` and `glow`. One lazy loader chunk (GLTFLoader and MeshoptDecoder), 25 KB gzip or less.
- A model replaces its coded shape only while the court is covered, never in view. Late or failed: the coded shape stays for that visit. Nothing waits for a model: not the front door, not the reveal.
- The reveal still dims everything: models take their light from the same house, sign and jumbotron levels.
- Order: hoop, ball, jumbotron, portal, seats, jerseys, tables, benches.
- **Size (lead, 2026-12-27):** the main 3D chunk may reach 265 KB gzip (262 at first; raised with the floor audience and lighting). three's own GLTFLoader keeps about 6 KB more of three in it; a hand-written loader would save that and cost more in upkeep. It loads in the background, outside the 200 KB before the shot. Splitting it stays on the M6 list.

## Notes on the dressed court (Darian 2026-12-27). "Overall, the structure is really awesome!"
1. **Back hoop faces the wrong way:** the visitor sees its back. Both boards face centre court.
2. **One colour per tunnel:** frame, label border on all four sides, strips, rails and wash are all that room's colour. Today some edges carry another room's (Locker room's label has a pink edge, Walk of Fame's a purple one, Press room's a red one).
3. **An audience on the floor:** courtside chairs with people in them on the side opposite the team benches (around the announcers' table) and behind both hoops, in two rows where there is room, and near the tunnel mouths, so the floor beside the tunnels no longer looks empty. The team benches stay as they are. All of it stays at least 1 m clear of every walk to a tunnel and off the playing floor.
   - Courtside people are 6 to 15 m away, so flat cut-outs won't do: a few simple seated figures with real volume, about 150 triangles each, instanced, in varied clothes. No faces, no logos.
   - Limits (lead): low stays at 58 calls / 75k triangles; medium 68 / 110k; high 76 / 135k.
4. **A lighting review of the whole court,** then the changes it finds: does the light look natural from every stop, where does it come from, what is too dark, flat or glaring. The mood stays: a dark arena with the house lights up.
5. After this: the PR, then the Rafters, then the Press room.

## Tunnels become part of the stands (Darian 2026-12-27)
Darian: "Awesome! Natural now", but the tunnels look like portals; they should "blend and be as one with the chairs", and no one in the audience may have their view blocked by a hoop or a tunnel.

**1. A cut in the stands, not a frame in front of them.** Today a free-standing frame 4.8 wide stands at the front wall in a gap 6.8 wide, with a dark metre on each side. Instead, as in a real arena:

| Part | Numbers (metres; "behind" means from today's mouth, along the tunnel) |
| --- | --- |
| Cut | 4.8 wide, straight, from the front wall to the face. The seat rows end right at it on both sides |
| Side walls | Concrete, stepping up with the rows, 0.15 to 0.3 above each tread, a handrail on top; the same material and light as the front wall and aisles |
| Face (opening 4.0 x 3.2) | 4.3 behind, where row 6 (0-based) has its tread at 3.94. Rows 6 and 7 run on over the tunnel, with seats and people like their neighbours |
| Sign | On the wall over the opening, between it and the row above: about 4.6 x 0.85, centre about 3.65. Slim, set into the wall, one colour rim, no housing |
| Light | The room's colour comes from inside the tunnel and spills onto the side walls, the floor and the nearest seats, fading out. No glowing outline round the whole opening: a thin strip on the inner edge at most |

- **The paths don't change.** Mouth, heading and distance stay; the camera walks through the cut, then under the seats. The corridor still reaches 8 behind the mouth or a little more, still goes black for the swap, and its strips still light from the mouth inward.
- The sign's letters stay at least 12 px high from the tunnel stops at 390x844. Taps on the cut, the opening and the sign all enter the room.

**2. Everyone can see.** From each seated head on the floor and in the first three rows of the stands, a straight line to the ball's spot (0, 1.0, -6.8) and to centre court (0, 1.0, 0) is not blocked by a hoop's stand or pad, a tunnel wall, a table or a bench. Whoever is blocked moves or goes; nobody sits right behind a hoop stand or against a tunnel wall. Boards and nets high up don't count. A unit test checks every seat.

**3. Limits:** calls and triangles stay within 58 / 75k, 68 / 110k, 76 / 135k. Removing the frames, housings and dark panels should pay for the two rows on top.

**Checks:** all five stops and both walk-ins from the front, both sizes, next to today's (artifacts/lead/v2d.jpg, v2p.jpg); no gap, dark slab or floating person at any of the four cuts; walk recordings unchanged. This also has to settle the thin black strips by Film Study.

**From Darian's screenshot of the old tunnel (2026-12-27, artifacts/style-refs/tunnel-blocks-crowd.png):** "push the tunnel back a bit more", and people "shouldn't get blocked at all. Maybe remove the crowds around that area".
4. **No half-hidden people from the visitor's side either.** From all five stops, nobody on the floor or in the lower bowl is partly covered by a tunnel wall, face or sign, a rail, a hoop's stand or pad, a table or a bench: they are fully visible from the waist up, or not there. Hoop glass and net don't count, nor do people in front of other people.
   - **An aisle on each side of every cut,** about 1.2 m wide, with steps and no seats or people, as real arenas have. So nobody ever stands against the wall.
   - **Over the opening:** the row right above the sign stays empty or gets a low parapet with nobody behind it; people start where they are seen whole.
   - **Behind the hoops:** nobody within the width of the pad plus one seat on each side, seen from the stops.
   - A test projects every figure and chair at the five stops against those solids.
