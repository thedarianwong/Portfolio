# M6-B golden hour: final check (head deb23d1; first pass on 72fc0c2)

Summary: FAIL (1 repeatable regression, 3 findings for the fixes). Everything else passed or is marked not checked.
Builds: debug `dist-vibes-test2` (deb23d1), normal `dist-vibes-normal2`; base db0e996 in `dist-base-debug`. Headless Chromium (channel chromium, --enable-unsafe-webgpu), WebGPU and forceWebGL=1.

## After this report (lead, final head)
- Finding 1 was the test's own pointer: after the swipe it rests on the Hall of Fame door, whose hover colour is now a solid fill. The court is the same
  (the difference picture shows that door and the moving crowd only). The spec now moves the pointer away before its picture: 0.80% and 0.73%, all 26
  tests of wire2-round2 pass. The 1% limit is unchanged.
- Finding 2: Shoot Around's arc and resting ball now go out with the room's light, so the black is black. The page's own navy comes before the 3D by design,
  and the doors stay usable while it loads.
- Review round 2 passed; its four small points are fixed. Unit tests 2,012, types and lint pass. Scene 268.17 kB, Shoot Around 3.68 + 1.92 kB.
- Not run again on the final head: the full e2e suite and axe (the changes since are the arc's light, the focus rule for titles and retry paths).

## Failures and findings first
1. **FAIL, product (repeatable): `wire2-round2.spec.ts:241` "skip mid-reveal matches the /court deep link", desktop.** Diff 1.952%, 1.955%, 1.952% in three runs (limit 1%). Same test on db0e996 passes: 0.714%. Portrait passes (0.79%). The picture after a mid-reveal skip differs from the deep link on desktop by about twice the allowed amount. Not flaky; not loosened.
2. **Finding, direct links are not "truly black" before the court (desktop and phone, WebGPU and WebGL, empty cache).** Frames every 17 to 50 ms (sheets `sheet-cold-*.jpg`): first 250 to 480 ms shows the page's dark navy (mean rgb about 0.07, 0.13, 0.19) with the bar, then pure black, then the scene at about 0.75 s.
   - /court desktop: while black, the six doors and the court title are already on screen.
   - /personal phone: while black, the white ball arc, the ball dot and the Japanese title are already drawn (`sheet-cold-phone-personal-black-phase.jpg`).
   - Good: zero orange-tinted frames before the scene, the ball is already at its end in every frame, no replay seen at 250 ms steps, no return to black after the scene shows. (The first frame of every capture is white = about:blank before the page loads; not counted.)
3. **Finding, way back, desktop:** in the screencast the doors row is not on screen until the court picture is lit again (room, black 0.38 to 0.72 s, court at 0.73 s, doors by 0.9 s, see `sheet-way-back-projects-desktop.jpg`). But the DOM says the doors and court title are visible (opacity above 0.05) 45 to 100 ms after the click, so they sit in the page early at very low opacity or covered. I checked pixels for projects only. A small hint line appears during the black. Phone: menu button present at once; court title 0.9 to 1.2 s (3.2 s once, under load); it always appears (6 of 6 rooms, both sizes).
4. Not a regression, but noted: a tap on the court at the very moment the state becomes `court` does nothing on both builds (db0e996 too); from +1 s the ball tap starts the walk-in in 17 to 68 ms at both sizes. The centre-of-screen tap in my script is not a tunnel target; it never starts a walk-in on either build (my test's choice, not a bug). The new picking chunk works from +1 s.
5. Not a regression: phone Locker Room (/work): all six plate links sit stacked at one 44x44 box (173,400) with the canvas on top, so a tap on a plate opens nothing at first view. Identical on db0e996. Plates are reached by the look arrows and the "In this room" list.
6. Phone, Shoot Around (and a direct look at the captures): icon buttons sit over the big DARIAN WONG / MYCAREER sign and partly hide its letters on 390x844 (`sheet-rooms-phone-end.jpg`). Judge by eye.
7. Press Conference on a phone (people zoomed at 3x, `press-phone-zoom-*.jpg`, new head): I see no detached or broken arm. Two spots for scene-dev to confirm: the raised pink-shirt arm passes in front of the seated person behind its shoulder (looks like draw order, not a hole); small orange hand tips stick out under the pink shirt's hem (hands behind the back). Only the end frame was zoomed; the seeks at `hold` and `stairs` render all black at +1.3 s (same method, cause not checked; possibly the walk-in dip).
8. Headless limits: `wire2-hardware.spec.ts:171` fails with "reference is black" on both builds (canvas readback); popup check with WebGL on a phone timed out taking a screenshot (software GL), so that one case is not checked.

## Task 1: e2e specs
No spec in tests/e2e needed a change: no assertion was edited. On 72fc0c2 the full suite (WebGPU build, both sizes) gave 444 passed, 85 skipped, 3 failed (wire2-hardware:171 known; wire2-round2:241 above; one portrait wire2-intro:105 timing case). On deb23d1 I reran court-nav, wire-scene, wire-modes, wire-routes, wire2-round2, wire2-round3 and m3l-look (includes check 4: no on-screen pipeline in the walk-in): 99 passed, 16 skipped, 1 failed (round2:241). wire2-intro:105 (skip at every reveal label) failed in different cases under load on 72fc0c2, and passes 79 of 80 quiet on deb23d1 (the 80th is round2:241). Not rerun on deb23d1: the rest of the suite (wire1-*, wire2-intro others, wire2-hardware, no-js, smoke, wire-split); those did not change with the fixes as far as the diff shows, but this is not proven. forceWebGL: the specs have no WebGL switch (only m3l-look does, and passed); WebGL is covered by my scripts below.

## Task 2: every room, deb23d1, 1280x800 medium and 390x844 low, WebGPU and WebGL
(`tests/e2e/m6b-rooms.mjs`; screencast of each walk-in)
- Walk-in: all 6 rooms x 4 configurations reach the right room in 8.5 to 8.9 s; 0 white frames; 0 blank frames in the last 20%; lowest mean luma 0.005 (the designed dip).
- Skip at 1.5 s and 5 s: lands in the room in 7 to 117 ms, right URL, all 48 cases.
- Direct link: right room with a canvas, all 24.
- Way back: Back to court returns to /court; browser Back returns to the room; Forward to the court: 24 of 24.
- Console errors: 0 in all four runs. Stand-in shapes: none seen on the sheets (by eye, `sheet-rooms-*.jpg`); no automated check exists.

## Task 3: links, buttons
- Six doors, both sizes: page order Hall of Fame, Locker Room, Film Study, Press Conference, The Retirement, Shoot Around; each has an icon and its Japanese word, each opens the right room (12 of 12). Phone: in the Rooms menu, 365x72 each.
- Every exhibit link, desktop: 26 of 26 open their pop-up and Escape returns to the room URL. Phone: 20 of 26 the same; the 6 Locker Room plates are finding 5.
- Link boxes drawn on captures: `artifacts/m6-b` not kept (PNG size); drawn to /tmp by `m6b-links.mjs` and looked at on 72fc0c2; not re-judged on deb23d1 (not checked).
- Motion and Sound: rounded switches 44 px high, aria-pressed flips; the icons are CSS (my script looked for an svg and found none). Map at x=16,y=8 (desktop), 12,8 (phone): top left. Look arrows centred at 400 of 800 and 422 of 844: half height. Phone menu open: the map goes visibility hidden (hidden fully). The court status text ("Facing ...") stayed empty in my script, so the look arrow's effect was not read (not checked).
- Keyboard: Tab order Back to court, Hall menu, Motion, Sound, the three frames, In this room; Enter opens, Escape closes to the room.
- Focus ring (`m6b-fixes.mjs focus`, WebGPU, motion and simple, court/projects/press, both sizes): every button, link, look arrow, toggle and door has a 3 px white outline plus a 6 px dark ring. Exceptions by design or style: skip link (3 px near-white outline, faint shadow), and Back to court in simple mode (dark 3 px outline on its cream button). Focus ring on WebGL: not run separately (DOM only, same code).

## Task 4: simple mode, reduced motion, axe, widths
- axe, 36 routes: simple 1280x800, simple 390x844, motion 390x844: 0 A/AA violations in all three; best-practice notes only (region).
- Simple and reduced-motion, 7 places x 3 modes: no canvas, data-mode simple, h1 and links present, page background rgb(7,28,46) on every page (same dark navy, not per room). Computed text contrast below 4.5 (3 for large): 0 of 11 to 47 per page.
- Widths 320, 360, 768, 1024, 1440 and 844x390, 7 places each (42 pages): no sideways scroll, no control cut off or overlapping, all visible controls at least 44 px (pop-ups excluded), Japanese titles over no control. Geometry only; I did not look at all 42 by eye, and wrapping is judged only by clipped text.
- Not checked: browser-measured contrast of painted names and the jumbotron on the captures (4.5:1 / 3:1).

## Task 5: draw calls, triangles, frame time (direct link, median of 40 frames; my counter counts every draw in every pass, so totals exceed the nominal limits on both builds)
Court: low 62 calls / 59,859 tris (db0e996: 63 / 60,257); medium 80 / 107,933 (81 / 108,331); high 92 / 122,929 (93 / 123,327). So the court is 1 call and 398 triangles lower than before and under the triangle limits (75k / 110k / 135k).
Rooms vs db0e996 (calls / tris): projects, work, education: 0 to +1 / 0 to +96; research +1 to +3 / +348 to +640; press +9 to +14 calls / about -1.6k tris; Shoot Around (/personal) +19 (low), +31 (medium, high) calls and +39k (low), +81k (medium), +93k (high) tris, because the gym is now fully drawn on a direct link (it matches the court's own numbers: 62 / 55,605 low; 77 / 99,347 medium; 89 / 114,343 high; base direct link showed 43 to 58 calls). Within the court limits; no room limit document says otherwise.
Frame time: median 16.6 to 16.9 ms on every tier, place and both builds (worst frame 17 to 21 ms): vsync-bound in headless, so it cannot show a difference; a real GPU or phone measurement was not done.
Sizes: scene chunk 268.06 kB gzip (vite's unit, limit 269; db0e996 268.38; 72fc0c2 269.01 was 10 bytes over, now fixed); by `gzip -9` bytes 264,909 (db0e996 265,256). index 21.20 kB (db0e996 20.27), far under the 200 KB door budget. New chunks: picking 0.87, shootAround 3.66 + shootNames 1.92. Binary assets: identical to db0e996 (court 772 KB, hall 28 KB, work unchanged).

## Fix checks (deb23d1)
- Cold /court and /personal, empty cache, desktop high and phone low, WebGPU and WebGL: see finding 2. Console errors 0.
- /personal/basketball and /projects/data directly, then close: pop-up opens, closes to /personal and /projects, picture mean luma stays 0.19 to 0.45 (never black), both sizes, WebGPU; desktop also WebGL. Pop-up opened within 0.4 s of load: opens /personal/basketball, closes cleanly, luma 0.17 to 0.26.
- Way back: finding 3. Focus: above. Picking: finding 4.

## Other
- JS before the shot, room assets: above. Lint, types, unit tests and normal build were the coordinator's and not repeated.
- Disclosure: I created two temporary probe files in tests/e2e (zz-work-probe.mjs) and removed one and moved one to /tmp; otherwise nothing deleted. Build folders dist-vibes-test2, dist-vibes-normal, dist-vibes-normal2 and dist-base-* left in place.

## Files
Sheets (jpg, each under 400 KB): `sheet-rooms-desktop-end.jpg`, `sheet-rooms-desktop-webgl-end.jpg`, `sheet-rooms-desktop-direct.jpg`, `sheet-rooms-phone-end.jpg`, `sheet-cold-desktop-court.jpg`, `sheet-cold-phone-personal.jpg`, `sheet-cold-phone-personal-black-phase.jpg`, `sheet-way-back-projects-desktop.jpg`, `press-phone-zoom-people.jpg`, `press-phone-zoom-raised-arm.jpg`.
Scripts: tests/e2e/m6b-rooms.mjs, m6b-links.mjs, m6b-fixes.mjs, m6b-ui.mjs, m6b-perf.mjs, m6b-press.mjs (new; no spec changed).
