# M5-B1: The Retirement (the rafters moment for education)

**Owners:** lead, content-dev, scene-dev, camera-dev, ui-dev, test-runner   **Branch:** `feature/m5-b-rafters`, cut once the round court (M5-C, with its floor audience and lighting change) is merged; one PR   **Status:** approved by Darian 2026-12-27

## Goal
Two school jerseys light up overhead, one after the other, and then Darian's SFU jersey is pulled up between them. Beats, sound and end frame: `docs/walkins/rafters/treatment.md`, approved 2026-12-27. PRD: Storyboard 3 (Rafters), content table. **Covers** FR-6 to FR-16, FR-18, FR-26. **Facts:** only the treatment's schools, jerseys and years, plus SFU's existing entry.

## 1. How it fits the walk-in machinery
It is a normal `walkIn(education)` with labels `dim, sixteen, eighteen, rise, retired, end`. State, URL, skip, deep link and sound events work as in other rooms. **What the template can't do:** `buildWalkIn` always walks into a tunnel, goes black and swaps the place. So:
- **New `src/paths/education.ts`** builds its own timeline from `createTrack` and the exported head helpers. It returns a `SwapTimeline` from `court` to `court` with `swapAt: 0`.
- **`swapRun.ts`:** `swapAt` 0 means no swap. The run starts on the `after` side, so it never waits for black, and a skip lands on `end` at once.
- **Back:** not `buildBack`, which goes black. One 0.9 s move from the end view to the hoop view while every level returns to the standing court. `back()` starts from the end light, not from `LIT`.
- **Reduced motion** (2.4 s): every light, crowd included, fades to 0 by 0.8 s; the view cuts at 0.9 s; the end look rises. SFU already hangs. Back uses today's `buildBack`.
- **From any facing:** `dim` lasts 1.2 s, or angle / 90 seconds if that is longer (Film Study: 1.65 s, 8.95 s in all). Anything beyond that comes out of `retired`. A running turn hands over its speed, as in the tunnels.
- **`main.ts`:** add `education` to `WALK_ROOMS`; ask `screenRect` for `{ kind: 'jersey' }` in this room.

## 2. Light
**Existing levels used:** `house:1` to `house:4`, `jumbotron`, the four `sign:*`, `rafters`, `crowd`. The phone lights follow `crowd` only, so they stay on when the house falls.
**`room:spot:*` can't be reused:** every tunnel walk-in sets those to 0 while the court is still on screen, so the jerseys would go dark. Five new levels instead (section 7), each resting at the value that is today's court, and left out of `BLACK` and the `room:` lists. The reveal and the other walk-ins never touch them.

| Level | Standing court | `dim` | `sixteen` | `eighteen` | `rise` | `end` |
| --- | --- | --- | --- | --- | --- | --- |
| `house:1` to `4` | 1 | to 0.1 in 0.9 s | 0.1 | 0.1 | 0.1 | 0.35 |
| `jumbotron` | 1 | to 0 in 0.6 s | 0 | 0 | 0 (SFU passes in front of it) | 0.35 |
| `sign:*` | 1 | to 0.15 | 0.15 | 0.15 | 0.15 | 0.3 |
| `crowd`, `rafters`, `tunnel` | 1 | 1 | 1 | 1 | 1 | 1 |
| `retire:left` (CHMS) | 1 | to 0 by 0.6 s | to 1 in 0.4 s | 1 | to 0.5 | 1 |
| `retire:right` (MD) | 1 | to 0 by 0.6 s | 0 | to 1 in 0.4 s | to 0.5 | 1 |
| `retire:middle` (SFU) | 1 | to 0 by 0.6 s | 0 | 0 | to 1 in 0.2 s | 1 |
| `retire:spot` | **0** | 0 | 0 | 0 | to 1 in 0.2 s | 0.7 |
| `retire:rise` | 1 | cut to 0 at 0.9 s, unlit | 0 | 0 | 0 to 0.9 | 1 |

- A jersey's brightness is its own level times `rafters`; `retire:spot` adds up to 1.2 times more on SFU. At rest that is exactly today's brightness rule.
- **The spotlight** comes from the roof ring behind the visitor (0, 12, 14), so it lights the front of the jersey. The scene aims it from `retire:rise`, so it climbs without its own level. One soft cone and a pool on the floor.
- **The end light is a standing light.** A deep link plays no timeline, so the scene holds `STANDING_LIGHT.education` (the `end` column) beside `END_FRAMES` in `rig.ts`. `hall.ts` applies it on entering `education` and restores the standing court on leaving. camera-dev copies the numbers; a test keeps them equal.
- **Restored everywhere:** back ends on the standing court; browser back or Motion off mid-moment uses today's `seek('reveal', 'end')`, which resends every level. **Fog:** education is 0.01 and the court 0.02, so the air would jump at `end`. Set education to 0.02 (`palettes.ts`).

## 3. The jerseys
**Before the moment:** all three hang in the rafters, in their colours and letters, readable from the hoop view. **Why "the newest goes up" still works:** the moment is a flashback. `dim` puts out all three jerseys; while SFU is unlit and invisible it moves to the floor. Its place overhead is an empty rope while the other two light up, and then it goes up again. Nothing vanishes in view, and the court never looks unfinished.

| | CHMS 16 | SFU 26 | MD 18 |
| --- | --- | --- | --- |
| Centre when hanging (x, y, z), metres | (-2.9, 9.9, -11.3) | (0, 9.9, -10.0) | (2.9, 9.9, -11.3) |
| Body, then trim and letters (our first picks; content-dev checks SFU's red against SFU's own brand page) | orange `#F26A1B`, green `#0B6B3A` | maroon red `#A6192E`, white `#FFFFFF` | black `#17181C`, silver `#C3C7CC` |

- **Size:** the model at twice its scale, 2.2 x 3.0 m. Today's are 39 px wide in the first view, too small to read; these are about 78 px at 1280x800, with chest letters 12 px or taller. SFU is nearest, so it is the biggest. Beams move up from 11.1 to 12.0.
- **Who hangs where comes from the data:** the highest number takes the middle; the others go left, right, left, outwards, oldest first. A fourth school needs no code, but gets no beat of its own.
- **Paint:** one canvas atlas for all three, laid on the front from the jersey's own coordinates: lettering on the chest, big number under it, an outline in the second colour where contrast is under 3:1 (`plateInk`, `inverseAgxNode` and the font from the Locker Room). The model's darker bands take the trim colour. Backs stay plain. No logos or crests.
- **The lift:** SFU waits under its own rope, in the key 3.2 m behind the ball, so the rope hangs straight. (The treatment says "top of the key"; the ball is there.) It is folded over its bar at 2.1 m: "SFU" shows, the lower half is folded up behind. 3.2 to 3.9 s: the spot hits it and it hangs still. 3.9 to 6.8 s: the rope takes the weight, "26" drops open over the first 1.5 m, then one long pull, slowing at the top (`sine.inOut`, peak about 5 m/s).
- **The settle** is `retire:rise` from 0.9 to 1: a 6 cm bounce on the rope and a 4 degree swing that dies away before `end`. It depends only on the level, so seeks repeat.
- **Taps:** each jersey has one hit shape that follows it and also answers `screenRect`. Today the coded jerseys are hidden once the model is in and aren't marked `pickProxy`, so from the code a tap should miss them; check first.
- **Loading:** paint, rope, fold and spotlight live in a new lazy chunk, `src/scene/retirement.ts`, loaded with the models and applied while the court is covered. If the model fails, the coded shape gets the same paint. If the chunk fails, plain jerseys in their colours hang and the moment still plays.

## 4. Camera
Eyes at 1.6 m. The visitor steps forward from z = 2.0 to z = 0.8 during `dim`, then only the head moves. Lenses are 1280x800 / 390x844.

| Beat | Looks at (x, y, z) | Lens | Move |
| --- | --- | --- | --- |
| `dim` 0.0 | (0, 3.0, -10) | 60 / 66 | From wherever the visitor faced; `sine.inOut` |
| `sixteen` 1.2 | (-2.9, 9.9, -11.3) | 34 / 48 | 0.7 s, then hold |
| `eighteen` 2.2 | (2.9, 9.9, -11.3) | 34 / 48 | 0.6 s, then hold |
| `rise` 3.2 | (0, 1.4, -10), then SFU's centre all the way up | 40 / 52 | 0.55 s down, hold, then follows a touch behind |
| `retired` 6.8 | the end view | 40 / 70 | Opens out from 6.9 to 7.9 s |
| `end` 8.5 | (0, 8.74, -10.2) / (0, 7.95, -10.2) | 40 / 70 | Still |

Calculated in px; captures confirm:
- **End view, 1280x800:** SFU 178 wide, y 222 to 415; the others 165 wide, y 284 to 470; row x 323 to 957; the dim jumbotron whole below, y 527 to 743.
- **End view, 390x844:** SFU 97 wide, y 291 to 399; the others 90 wide, y 326 to 429; row x 20 to 370; jumbotron and the crowd's lights below. Clear of the bar, the Rooms button (down to about y 104) and "In this room", bottom left.
- **Hoop view:** SFU at y 131 to 235 (desktop) and 138 to 248 (phone), at least 22 px above the jumbotron.

## 5. Data and pages (content-dev)
- **Remove** `langara-capilano` and `rookie-jersey` with their `content/*.md`. **Add** `chung-hwa-middle-school` (2016) and `maktab-duli` (2018): status Graduated, `org` the school's name, no role, one line and story `[PLACEHOLDER]`. SFU keeps its entry and gains the new fields. Order: SFU, MD, CHMS, newest first. **Counts stay at 19 exhibits and 30 routes.** `Transferred` stays in the status list, unused.
- **Validation:** `jersey` and `trim` allowed on work and education; `lettering` (2 to 5 capitals) and `number` (1 or 2 digits) on education only. **HTML:** the painted words ("SFU 26") also appear on the room's list and the exhibit page.
- **Old links** to the two removed pages give a 404, like any unknown path; nothing in the site points to them. No redirect: the site isn't public yet.

## 6. Ways in (ui-dev)
- **Rooms menu, desktop button:** play the moment; Tab onto the button still turns to the hoop. Neither needs a change.
- **Tap on a jersey from the court:** plays the moment (today it opens the page straight away). `machine.ts`: `PICK(jersey)` on the court goes to `walkIn(education)`; in the room it opens that exhibit.
- **`PANEL_ROOMS`:** no change. Education was never in it, so the visitor lands on the view, with "In this room" for the list. **Links over the jerseys:** `roomLabels.ts` places them, left to right; its one change is that the link's words start with "SFU 26". `skip.ts` gets `/education`.

## 7. Contracts (lead, `src/types/`)
```ts
// exhibit.ts, The Retirement only (jersey and trim now serve it and the Locker Room)
lettering?: string; // across the chest, e.g. "SFU"
number?: string; // the big number, e.g. "26"; the highest hangs in the middle
// scene.ts. At rest all are 1 except 'retire:spot', which is 0: the standing court.
export type RetireLevel = 'retire:left' | 'retire:right' | 'retire:middle' | 'retire:spot' | 'retire:rise';
setLightLevel(light: RevealLight | WalkLight | RoomMove | RetireLevel, level: number): void;
```

## 8. Sound (ui-dev, code only)
A `RetirementVoice` in `roomSounds.ts`. `dim`: the murmur falls to a hush. `sixteen`: E3. `eighteen`: G#3. `rise`: pulley clicks spaced by the lift's own curve, and a slow clap that thickens. `retired`: B3 completes the chord, with one deep hit and full applause. Applause is gone 2 s after `end`. `audio.ts` and `walkSounds.ts` start a new walk only on `turn`; `dim` must count too.

## Files
| Owner | Files |
| --- | --- |
| lead | `src/types/{exhibit,scene}.ts`, `src/main.ts`; PRD lines 38 (green allowed on the CHMS jersey), 59, 91, 135, 159 ("Studies completed"), 182 to 184, 317, 434, plus rows for `trim`, `lettering`, `number` |
| content-dev | `src/data/{exhibits,schema,pages,palettes}.ts` and tests, `content/`, `scripts/prerender.test.ts` |
| scene-dev | `src/scene/{courtLayout,layout,arena,hall,rig,walk}.ts`, new `retirement.ts`, `blender/jersey.py` and `jersey.glb` only if the bands need it, `tests/scene/` |
| camera-dev | `src/paths/{track,tuning,poses,swapRun,index}.ts`, new `education.ts`, `tests/paths/` |
| ui-dev | `src/state/machine.ts`, `src/ui/{roomLabels,skip}.ts`, `src/audio/{audio,walkSounds,roomSounds}.ts`, `tests/ui/` |
| test-runner | `tests/e2e/`, `artifacts/m5-b1/` |
| Nobody | The tunnels, bowl, crowd, `src/shot/`, `reveal.ts`, another room's files |

- **Build order:** 1. Contracts, `main.ts` and data. 2. **Rough:** painted jerseys at full size, plain cone, no fold or swing, real camera, timing and light. **Stop: Darian's notes, on the phone.** 3. Dressing: fold, swing, rope, spotlight, sound. 4. Checks, one look at captures, one review, PR.
- **Budgets:** calls and triangles stay within M5-C's limits (58 / 68 / 76 and 75k / 110k / 135k); this adds at most 4 calls. Main 3D chunk stays under 262 KB gzip (260.5 now): at most +0.5 KB there, `retirement.ts` 4 KB. Paths +2 KB, sound +2 KB, entry +0.3 KB. No new downloads except a re-exported jersey, 25 KB at most.

## Acceptance checks
1. [ ] Labels and times as in section 4; under 9 s from all five stops and mid-turn; head under 150 degrees a second; camera 0.3 m clear of everything (unit).
2. [ ] Hoop view: three jerseys, letters readable, SFU in the middle, clear of jumbotron and controls, both sizes (unit, reviewer).
3. [ ] SFU is never seen to vanish or jump: `retire:rise` cuts only while `retire:middle` is 0 (unit).
4. [ ] Skip in every beat, browser back mid-moment, back, Motion off and on, and leaving for another room: each lands on the right view with the right light (unit, browser).
5. [ ] `/education` and `/education/<id>` open with no moment, in the same light and view as `end`. No jump in light or fog at `end`.
6. [ ] Reveal and tunnel walk-ins unchanged: `walk-of-fame.recorded.json` and `rooms.recorded.json` unedited (unit).
7. [ ] End view: each jersey takes a tap and a keyboard link and opens its own page, both sizes; targets at least 44 px. Simple mode lists the three schools; the removed names appear nowhere in the build.
8. [ ] Contact sheets, both sizes: hoop view, all six labels, 1 s into the lift, back. Phone lights stay on throughout; nothing flashes. WebGPU and `forceWebGL=1`, no console errors, no hitch over 50 ms when the spot first lights.
9. [ ] Darian, on the phone: "these are the schools, and the newest just went up", with no caption.

- **Tests that encode the old behaviour:** `schema.test.ts` 56, 201 to 217; `pages.test.ts` 104; `prerender.test.ts` 119; `no-js.spec.ts` 100; `machine.test.ts` 106; `ui/fixtures.ts` 53 to 55; `labels.test.ts` 37; `walk.test.ts` 502; `endframe.test.ts` 25, 108; `solids.ts` 102; `court-layout.test.ts` 131 to 142, 256 to 269; `layout.test.ts` 7; `model-swap.test.ts` 141.
- **Out of scope:** Press Conference, Shoot Around, swipe up, stories and one-liners, crests, visible people clapping, other court changes.

## Risks
- **Bigger jerseys change the approved first view.** Judge that first in the rough. Fallback: 1.7 times scale.
- **Black on black:** MD 18 may read only by its silver. Raise its trim and outline before its light. **The fold** may look stiff. Fallback: a flat folded shape that drops open as it leaves the floor.
- **Late models:** `hall.ts` swaps them in only when every light is full, which never happens in this room. It must compare with the room's standing light.

## Darian's answers (2026-12-27)
1. All three jerseys hang from the start, and the moment plays as a flashback.
2. The colours are the right way round; shades are tuned on the rough version.
3. The number is the jersey number, with the short name across the chest above it, "just like regular jersey". It is also the graduation year.

## Notes on the rough version (Darian 2026-12-27)
"The jerseys, they all look awesome!" One fix: SFU 26 touches the ground at the start.
- **No fold.** SFU 26 hangs whole on its bar from the start, "SFU" and "26" both readable, its hem about 0.7 m above the floor, so the bar starts at about 3.8 m (was 2.1). `retire:rise` 0 to 0.9 is the bar's height from there to 11.4 m. This replaces the fold in section 3 and in the treatment.
- The eyes drop to the middle of the hanging jersey, not to 1.4 m. The heave and the pull keep their times.
- Timing and colours stay. Darian said nothing about the sound yet; ask again.
- Then the dressing: rope, hanger and swing.
