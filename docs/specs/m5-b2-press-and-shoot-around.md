# M5-B2: Press Conference and Shoot Around

**Owners:** lead, content-dev, scene-dev, camera-dev, ui-dev, test-runner   **Branch:** `feature/m5-b2-rooms`, stacked on feature/m5-b-rafters   **Status:** Darian asked to plan and build both, polish later (2026-12-28). Rough version first; Darian judges it there.

Treatments, which this spec follows: `docs/walkins/press-conference/treatment.md`, `docs/walkins/shoot-around/treatment.md`. **Covers** FR-6 to FR-13, FR-16, FR-24, FR-26. Under 9 s each, any input skips, no new dependencies, no facts that Darian hasn't given.

## A. Press Conference: "Next Question" (a room with its own place, like the Locker Room)
**Machinery:** `buildWalkIn` with `keyed` shots, place `press`, tunnel approach from the back left. Beats: `turn, pull, tunnel, hold, stairs, flash, sit, question, end`.

**Set** (local metres; the room's origin stays at z = -80; forward is -z, towards the reporters):

| Part | Place |
| --- | --- |
| Room | 14 wide, 16 deep, 4.6 high; dark walls |
| Stage | 9 x 4.2, 0.6 high, its front edge at z = 0, from x -4.5 to 4.5. Three steps on the left side, x -5.4 to -4.5, z 2.2 to 3.4 |
| Wall behind | z = 4.2, 9 x 3.2: a step-and-repeat of DARIAN WONG and HALL OF FAME, painted, in the room's silver and blue |
| Table | 4.4 x 0.8, top at 0.75 above the stage, centred at (0, z 0.7), black cloth to the floor; one mic, a glass of water, a small name plate DARIAN WONG facing the room |
| Chair | (0, z 1.7), facing -z |
| Reporters | Four rows of eight from z = -2.4 to -7.5, the courtside people and chairs, tinted dark; some hold a camera or a phone. Nobody blocks the one who asks |

| Beat | Time (s) | Camera | Light and moves |
| --- | --- | --- | --- |
| approach | 0 to 3.5 | Shared; swap in the black | as elsewhere |
| `stairs` | 3.5 | From (-6.6, 1.6, 3.6) up the steps to (-3.8, 2.2, 2.8) by 5.0; eyes on the table, the lit wall passing on one side | `room:rise` stage spill first, `room:key` to 0.6 |
| `flash` | 5.0 | To (-1.0, 2.2, 1.9) by 6.4; the head turns out to the room | `room:drape` 0 to 1 over the beat drives the flashes, from a fixed pattern of at most five, never two at once and at most three in any second; `room:fill` on the reporters |
| `sit` | 6.6 | Down to (0, 1.8, 1.55) by 7.5 | `room:key` to 1 on the table |
| `question` | 7.8 | Still | `room:move:1`: one reporter raises a hand; `room:spot:1` on them |
| `end` | 8.6 | Still | All at 1; no flashes at rest |

**End view:** desktop from (0, 1.8, 1.55) to (0, 1.35, -4.5), lens 52, mic low and off centre. Phone: lens 66, looking a little lower, because the panel takes the lower 45% of the screen. The reporter who asks stays above it.
**Question panel (HTML, `src/ui/pressQuestion.ts`):** at `end` and on direct links, along the bottom: the question, then the answers in two columns on desktop and one on a phone, 44 px or more, dark with one accent line, in the mood of the reference and without its marks. Keys 1 to 4. It is the page's own list, restyled, so simple mode shows the same.
**Data:** `src/data/contact.ts`: `{ question, answers: [{ id, label, href | null }] }`. Every `href` is `null` until Darian supplies it; `null` answers are not shown, and with none the panel says "Contact links are coming." Nothing is guessed, no address is taken from anywhere else.

## B. Shoot Around: "Step Back" (on the court, like The Retirement)
**Machinery:** its own timeline like `education.ts`: court to court, no swap, its own way back, a standing light at `end`. Beats: `alone, dribble, stepback, release, flight, swish, end`.

- **Alone again (ADR-003):** house, crowd, jumbotron and signs go to 0; the phone lights go out with the crowd. One warm light on the visitor and the front hoop.
- **The shot:** the visitor walks from the standing spot to (0, 1.6, -4.6), just behind the arc, dribbles twice, steps back to (0, 1.75, -3.4). Release at (0.2, 2.35, -3.9). A true parabola, apex 5.6 m, 1.54 s at real speed, played in 3.5 s, then real speed for the drop. The ball on the floor is the one in the hands: never two balls.
- **Signs:** one per interest at equal steps along the arc, alternating left and right of it by 0.7 to 1.8 m so none hides another, each about the same size on screen, turned to the visitor. A thin line of light joins each to the arc. Sign i lights when the ball has passed it. At `end` the arc itself glows softly. Seven signs, which is also the most the arc takes; more would only be in the page's list.
- **End view:** standing at (0, 1.6, -3.4), looking up about 32 degrees at (0, 6.2, -10.5). Lens 62 on desktop, 74 on a phone. Every sign and the rim in frame, clear of the header and the "In this room" button, 44 px targets, names 12 px or more.
- **Afterwards** the ball lies under the hoop until the visitor leaves; back on the court it is at the top of the key again.

**Data:** exhibits with `room: 'personal'`. Until Darian supplies the list: `interest-1` to `interest-6`, title "Interest 1" to "Interest 6", everything else `[PLACEHOLDER]`. The real list replaces entries only, with no code change.

## Contracts (lead)
```ts
/** Shoot Around. At rest, on the standing court, all are 0. */
export type ShootLevel = 'shoot:key' | 'shoot:play' | 'shoot:flight';
// key: the one light. play: 0 the ball rests on the floor, then in the hands through both dribbles and the step back, 1 at the release.
// flight: 0 at the release .. 1 through the net; signs light as it passes them.
```
`spot` pick targets open `/personal/<id>`; a tap on the ball on the court plays the moment. The Press Conference uses the existing `room:*` levels.

## Files
| Owner | Files |
| --- | --- |
| lead | `src/types/scene.ts`, `src/main.ts` (`WALK_ROOMS`, pick kinds), PRD storyboards 3 and 7 |
| content-dev | `src/data/{contact,exhibits,schema,pages,content}.ts`, `content/interest-*.md`, prerender tests |
| scene-dev | `src/scene/rooms/press*.ts`, new `src/scene/shootAround.ts` (lazy), small hooks in `arena.ts`, `hall.ts`, `rig.ts`, `tests/scene/` |
| camera-dev | `src/paths/{press,personal,tuning,poses,index,track}.ts`, `tests/paths/` |
| ui-dev | `src/ui/{panel,roomLabels,index}.ts`, new `pressQuestion.ts`, `rooms/press.css`, `src/state/machine.ts`, `src/audio/roomSounds.ts`, `tests/ui/` |

**Build order:** contracts and data; then camera, scene and ui side by side; merge; captures; **stop for Darian's notes on both**; then dressing. **Limits:** press chunk 10 KB gzip, 60 / 80 / 100k triangles, 55 calls; Shoot Around chunk 5 KB, at most 6 more calls on the court; 3D chunk 269 KB; paths +4 KB; no new downloads.

## Checks (rough version)
1. [ ] Beat labels as listed; `end` under 9 s from every stop and mid-turn; head under 150 degrees a second.
2. [ ] Recorded walk-ins of the finished rooms unchanged.
3. [ ] Press: the wall, the flashes, the asking reporter and the panel read at both sizes; at most three flashes in any second, small areas only, none with reduced motion.
4. [ ] Press: no invented link or address anywhere; the empty state is honest.
5. [ ] Shoot Around: one ball at any time, on a true arc through the rim; every sign readable and clickable at both sizes, and none overlaps another.
6. [ ] Skip in any beat, browser back, direct links, simple mode and reduced motion end in the right view and light. The court is unchanged afterwards.
7. [ ] Darian, on the phone: "I know how to reach them", and "these are the things they love".

## Out of scope for the rough version
Hands and arms, cloth, camera models, real stories, the shootable mini game of the old plan (PRD storyboard 3: spots, misses, a shot of the visitor's own). It returns only if Darian asks.

## Supplied by Darian (2026-12-28)
1. **Contact:** email, LinkedIn and GitHub, in that order; no resume. The links are in `src/data/contact.ts`. LinkedIn and GitHub use the same user name as the email; Darian checks both on the rough version.
2. **Interests, seven, in order:** Basketball, Badminton, Volleyball, Photography & Videography, Building Projects & Coding, Stock Market, Shows & Anime. So the arc carries seven signs, one about every 0.44 s; long names may take two lines.

## Icons on the arc (Darian 2026-12-28)
Darian: "might need some icons, or flashes of what those interests are about, as the ball goes to the hoop, so they know: oh, this is what it is."
- **Each sign is an icon with its name under it,** about 1.0 wide and 1.2 high at a middle distance. The icon does the talking and takes about two thirds of it.
- **The moment the ball passes:** the icon flashes up bright at about 1.25 times its size, moves in one short way of its own for 0.35 s, then settles at its size and a calm glow, and the name fades in under it. It is never scaled up from nothing. One flash at a time, small, about 2.3 a second. Reduced motion: icons and names just fade in.

| Interest | Icon, drawn in code as glowing line art | Its short move |
| --- | --- | --- |
| Basketball | Ball with its seams | Spins a quarter |
| Badminton | Shuttlecock | Tips and drops a little |
| Volleyball | Ball with its panels | Bounces once |
| Photography & Videography | Camera with a lens | Shutter blinks once |
| Building Projects & Coding | Code brackets around a small block | Brackets snap apart, block lands |
| Stock Market | Candle chart with a rising line | Line draws upwards |
| Shows & Anime | TV screen with a play mark and two sparkles | Sparkles twinkle |

- One style for all: the same line weight, one accent colour each, readable at 48 px, no brands, characters or tickers.
- The icon belongs to the exhibit's id. An interest without a drawn icon gets a plain basketball outline, so a new one still needs no code change.
- The name is painted under the icon, and the page link carries the same words; the icon adds no text.
