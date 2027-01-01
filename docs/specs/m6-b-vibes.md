# M6-B: the "golden hour" look, everywhere

**Owner:** lead (integration), scene-dev, ui-dev   **Branch:** feature/portfolio-vibes   **Status:** approved by Darian 2027-01-01 (mock draft 7, plus the notes below)

## Goal
Replace the look of every room with the approved one: late sun, warm wood, slate blue, purple shade, pen lines. The layout, routes, walk-ins and content stay.

## What Darian approved (draft 7) and asked for with it
1. One film look for all rooms. Light must never blur or wash out details: the jumbotron's words, names, plates, jerseys, tapes and signs read clearly in every room.
2. Press Conference gets wall and floor textures like the other rooms (Hall of Fame's stone, Locker Room's wood). Its layout stays.
3. Court: whole wood court, nothing laid over it; tunnel paths are the colour of the ground beside the court.
4. Six room buttons: plain colour, icon, Japanese word. Order: Hall of Fame, Locker Room, Film Study, Press Conference, The Retirement, Shoot Around. Same in the phone menu.
5. Every other button is plain and rounded in its room's colour. Back to court is cream with an arrow. Motion and Sound are rounded switches with icons; off is dark with an outline.
6. Mini map top left. Look arrows at half the screen's height.
7. Film Study: simple screening room, a real play on the board (high pick and roll), cassettes, the screen's whole border in view at both shapes.
8. Shoot Around: same gym with the lights low; round icons only, no frames; names under them.
9. Hoop and ball match on the first screen, in the gym, Shoot Around and Film Study.
10. Press Conference: blue-purple double doors. Hall of Fame: cases further from the wall, parallel.
11. Japanese room titles on the screen, and MSSC on that locker's plate.

## Real build, not the mock
The first commit is the mock's source as approved. These replace its shortcuts:
- **Film pass** in its own module with named numbers per room. The room comes from the scene's own state, never from `location`; the change from room to room is smooth and never jumps during a walk-in.
- **Per tier:** phones (low) get a version that holds the frame rate. What is left out is measured and written down. The colours stay the same on every tier.
- No `!important` piles, no copied colour blocks: button colours are tokens, one rule per button kind. Dead rules from the old look go out of the files touched.
- The `MSSC` short name comes from the data, not from a text replace in the scene.
- Fix in passing: "moodscapist" too near the flag's edge; Photography sign over the SFU jersey; on phones the Building Projects sign over the jumbotron's name; lettering on the jerseys behind Shoot Around on a direct link; pop-ups and the press dock lose the glowing blue frame and match the buttons; the open phone menu covers the map fully or not at all.

## Acceptance checks
- [ ] Each of 1 to 11 in captures at `end`, 1280x800 and 390x844, high and low tier, WebGPU and `forceWebGL=1`; walk-in contact sheets for every room show no jump in colour.
- [ ] Painted names and the jumbotron: contrast of the letters against their plate, measured on the captures, at least 4.5:1 (large names 3:1).
- [ ] HTML text on every button colour at least 4.5:1; focus ring visible; targets 44 px; nothing overlaps at 320, 390 and 1280 px.
- [ ] Draw calls and triangles within the existing limits; scene chunk within its existing limit; door budget 200 KB. No limit is raised.
- [ ] Frame time of the film pass measured per tier against the version before, on the same machine.
- [ ] Simple mode: same content, same URLs, axe 0 violations. Lint, types, unit tests, build pass.
- [ ] Tests that pin the old colours or positions are updated to this spec's values, and say so. Budget, contrast and safety tests are not loosened.

## Out of scope
Stories and facts, new rooms, sounds, camera paths other than Film Study's phone lens, the CNAME and hosting.
