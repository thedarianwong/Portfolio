# M3-N: Court nav (every destination on screen, swipe and arrow keys)

**Owner:** ui-dev   **Branch:** feature/m3-n-court-nav (cut from feat/portfolio, PR into feat/portfolio)   **Status:** approved (Darian 2026-12-24)
**Lane order:** cut the branch after M3-W1 merges, since W1 also changes `src/ui/hall.css` and `src/ui/skip.ts`. It can run in parallel with M3-W2 and M3-L. It touches none of their folders.

## Goal
On the court in motion mode, show every destination as an on-screen button placed in its real direction. Swipes and arrow keys go toward the destination in that direction, and nothing needs a menu. Source: Darian's phone test on 2026-12-24 ("instead of dropdown for all the other rooms... buttons or swipe left/right/up/down"). PRD sections: Experience map; Storyboard 3 "Jumbotron (navigation)"; FR-9; Look and feel ("Mobile and desktop share the same navigation skeleton"). It replaces the M2 decision that left Film out of reach from the court.

## Covers
- **FRs:** FR-9 (the jumbotron list and Back to court still work from every room), FR-6/FR-7/FR-8 (routes, deep links and history are unchanged), FR-12 (travel goes through `PICK`, so walk-ins play once M4 and M5 add them), FR-16/FR-17 (simple mode is unchanged).
- **Budgets:**
  - The change lands in the entry chunk: at most +3 KB gz, with no `three` or `gsap`.
  - CLS <=0.1.
  - Lighthouse a11y stays at 100.

## Design
- **One nav, spread out.** On the court, the jumbotron's own six links (`nav.jumbotron > a[data-room]`) are laid out around the screen. The collapsed "Hall menu" button is hidden. There are no duplicate links, the nav landmark stays the same, and labels come from the prerendered `.sign` text. In rooms, the jumbotron stays the collapsed dropdown and Back to court stays as it is (FR-9).
- **Placement follows the court.** The source is `src/scene/arena.ts` TUNNELS plus `END_FRAMES.court`: the camera stands at centre court facing north. Up means "look up" to the Rafters. The north tunnel's Press Room goes in the bottom row as a button only (Darian 2026-12-24). Edge-anchored buttons, each with an arrow that is hidden from screen readers:

  | Destination | Real position | Screen position | Arrow | Key |
  | --- | --- | --- | --- | --- |
  | Rafters | overhead | top centre, under the controls row | ↑ | ArrowUp, swipe up |
  | Walk of Fame | west tunnel | left edge, middle | ‹ | ArrowLeft, swipe left |
  | Locker Room | east tunnel | right edge, middle | › | ArrowRight, swipe right |
  | Film Room | south tunnel, behind you | bottom centre | ↓ | ArrowDown, swipe down |
  | Press Room | north tunnel, straight ahead | bottom row, left of Film | ● | button only |
  | Shoot-around | ball at centre court | bottom row, right of Film | ● | button only |

  The bottom row sits in the thumb zone and above `env(safe-area-inset-bottom)`. Each button has an opaque `--ink-2` sign face, the room stripe from `--room-field` (set by jumbotron.ts, so the CSS has no room hex values), the orange focus ring, and a 44 px minimum size. Labels may wrap to two lines at 390 px.
- **Edge buttons, not labels on the 3D signs.** Fixed edge buttons work when a sign is off frame (Film is always behind the camera), need no contract change, and don't move. Labels projected onto the signs are deferred (Decision 3).
- **When the buttons show.** They show only when the state is `court` and the mode is `motion`, so never during `frontDoor` or `reveal`. The skip link is visible only in those two states, so it and the buttons never appear together. They show at once after a skip, on a `/court` deep link, or on a Back to court. They fade in with opacity only, over <=200 ms with `--ease-settle`. There is no scale. Under reduced motion they appear instantly.
- **Travel.** Every path ends in the link's own click: the button itself, a swipe, or an arrow key calling `link.click()`. The existing router then turns that click from the court into `PICK(room)`. There is no new event or route.
- **Arming.** Court input arms when the `court` state is entered. Any key or pointer press whose `timeStamp` is earlier than the arm time is ignored, so the press that skips the reveal never also travels.
- **Swipe rules.**
  - Swipes are read on `#hall-stage`, and only from touch or pen. A mouse drag does nothing.
  - Only the primary pointer counts. A second pointer cancels the swipe.
  - A swipe needs at least 48 px along its dominant axis, with that axis at least 1.5 times the other one, within 600 ms. Anything else is ignored.
  - A swipe that starts on a control is ignored. So is one that starts within 24 px of the left, right or bottom edge, where the system's back and home gestures live.
  - Taps (<=8 px) stay with the scene picker.
- **Keyboard rules.** Arrow keys work only on the court in motion mode, with no modifier keys, and not while focus is in a text field. `preventDefault` is called only when a key is handled. Each link gets `aria-keyshortcuts`.
- **Hint.** One line of draft copy, "Swipe or use the arrow keys", appears the first time the court shows in a page load. It has `pointer-events: none`, never covers a button, and hides after the first trip or after 5 s.

## Files (ui-dev folders only)
- `src/input/courtSwipe.ts` (new): `classifySwipe(start, end, viewport): 'left'|'right'|'up'|'down'|null`, which is pure, and `createCourtSwipe({ surface, onSwipe, now? })` with `setEnabled` and `dispose`. It only reports a direction.
- `src/input/index.ts`: export `createCourtSwipe`.
- `src/ui/courtNav.ts` (new):
  - the direction map (up `education`, left `projects`, right `work`, down `research`), with a comment citing arena.ts TUNNELS, END_FRAMES.court and this spec's Decisions;
  - arming;
  - the arrow-key handler;
  - swipe direction to `link.click()`;
  - the hint;
  - `sync(state, mode)`.
- `src/ui/jumbotron.ts`: `setCourt(on: boolean)` sets `data-layout="court"`, hides the menu button, adds the arrow spans and `aria-keyshortcuts`, and removes them when `on` is false.
- `src/ui/index.ts`: mount courtNav on `#hall-stage` and sync it in `render` and `setMode`.
- `src/ui/hall.css`: court layout by `[data-room]`, the arrows, the fade, the portrait rules and the safe area.
- `src/state/`: no change expected. If the router needs a change, report it first.
- `tests/ui/courtSwipe.test.ts`, `tests/ui/courtNav.test.ts`, and an update to the jumbotron DOM test.

## Needs the lead
- **Contract changes in src/types/:** none. If projected labels are picked later (Decision 3), they need `SceneApi.screenPoint(place: PlaceId): { x: number; y: number; onScreen: boolean } | null`, which would be specced then.
- **test-runner (tests/e2e/):** add court-nav captures and the bounding-box overlap check to the capture script.
- **Must not touch:** src/types/, src/main.ts, index.html, package.json, src/scene/, src/shot/, src/paths/, src/data/, content/, scripts/, tests/e2e/. Never draw labels in the canvas.

## Acceptance checks
1. [ ] typecheck and test pass, with pass and fail counts reported.
2. [ ] At 1280x800 and 390x844, in motion mode on `/court`, all six destinations are visible without opening anything.
   - Each one is at least 44x44 px and fully inside the viewport.
   - No button overlaps another button, the Motion or Sound toggles, or the bar (checked by a Playwright bounding-box test).
   - The positions match the table above (reviewer).
3. [ ] The court nav is the jumbotron's own links. There is one `nav.jumbotron`, and no second set of room links is in the DOM.
4. [ ] From the court, each of the six buttons sends exactly one `PICK(room)` to its room. ArrowUp and a swipe up go to Rafters (`/education`). ArrowLeft and a swipe left go to Walk of Fame (`/projects`). ArrowRight and a swipe right go to Locker Room (`/work`). ArrowDown and a swipe down go to Film Room (`/research`). Press Room and Shoot-around have no key or swipe. Each time, the URL becomes that room's route (DOM test plus e2e).
5. [ ] None of these do anything:
   - arrows and swipes in simple mode (where the arrows still scroll the page), in rooms, on `frontDoor`, during `reveal`, with modifier keys, or with focus in a text field;
   - the reveal-skipping keydown or pointerdown;
   - mouse drags, swipes shorter than 48 px, diagonal swipes, multi-touch, swipes that start within 24 px of the left, right or bottom edge, and swipes that start on a control.
6. [ ] A tap on a tunnel sign, a jersey or the ball still picks it.
7. [ ] Timing:
   - Captures at `reveal` labels `dark`, `house`, `sign-press` show no court nav.
   - At `reveal` `end`, after a skip, and on the `/court` deep link, the nav is visible.
   - The skip link and the nav are never visible together.
   - The fade is opacity only and <=200 ms.
8. [ ] Rooms: in every room, Back to court and the collapsed jumbotron work as they did before (FR-9 regression).
9. [ ] Simple mode: `/court` is unchanged (a static list, no arrows), and Lighthouse a11y is 100. In motion mode, Lighthouse a11y on `/court` is 100 and the text contrast is WCAG AA.
10. [ ] Budget: the entry chunk grows by <=3 KB gz (reported). Grep finds no `three` or `gsap` in src/ui or src/input. CLS is <=0.1 when the court is reached.
11. [ ] Captures go in artifacts/m3-n-court-nav/ as contact sheets at 1280x800 and 390x844:
    - `reveal` at `sign-press` and `end`;
    - the `/court` deep link;
    - the court with the focus ring on Walk of Fame;
    - the hint shown;
    - the place reached by ArrowUp (Rafters), by ArrowDown (Film) and by a swipe left (Walk of Fame);
    - a room with the jumbotron collapsed;
    - simple `/court`.
12. [ ] A usability check at the M3 gate, run with the "five friends play" session. Each friend uses their own phone with no instructions. Tasks: from the court go to the Film Room, then the Press Room, then the Locker Room. Pass: at least 4 of 5 reach the Film Room within 10 s, and at least 4 of 5 complete all three. Record whether each friend tried swiping and which way they expected it to go (an input for Decision 1). Results go in artifacts/m3-n-court-nav/usability.md.

## Out of scope
- Projected labels on the 3D signs.
- Swipes or on-screen buttons inside rooms.
- Camera or scene changes, such as turning toward a tunnel before the trip (walk-ins, M4 and M5).
- Changes to the front-door swipe.
- Nav sounds.
- Copy and type (the type look pass).
- Room names (`ROOM_NAMES`) and the jumbotron order.
- The shoot-around itself (M5).

## Decisions (Darian 2026-12-24)
1. Swipe direction: a flick toward the destination takes you there (swipe left goes to the left tunnel). Darian also likes the carousel-style drag, which is a possible option for a later look round, informed by the usability check.
2. Rafters and Press switch places. Up (swipe up, ArrowUp) goes to the Rafters ("look up"), top centre. Down (swipe down, ArrowDown) goes to the Film Room, bottom centre. Press Room joins Shoot-around in the bottom row as a button only. Left stays Walk of Fame and right stays Locker Room.
3. Fixed edge buttons now. Labels pinned to the 3D signs are not built.
4. On the court there is no separate "All rooms" dropdown. The six on-screen buttons are the full list, and the dropdown stays in rooms.
5. Yes to the one-time hint "Swipe or use the arrow keys": once per page load, gone after the first trip or 5 s.
6. No buttons or swipes inside rooms for now. Decide in the M4 template.

## Open questions for Darian
None.
