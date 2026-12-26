# M3-F room bar and lazy AudioContext: check report (branch feature/m3-f-room-bar; round 1 @ 8705a26, retest @ ca2c6dc)

Summary: PASS. Layout, sound, first-press hitch, lint, typecheck, unit tests, build and the full e2e run all pass.
One weakness is noted under item 3 (the hitch reproduced in only 1 of 6 baseline runs).

## 1. Layout (tests/e2e/m3f-room-bar.spec.ts, 24 tests per project)
- Every room (projects, work, research, education, press, personal), motion and simple mode, at 390x844 and 1280x800:
  Back to court, Motion, Sound (and the collapsed jumbotron button in motion mode) are each >= 44x44, no bounding boxes
  overlap, and a real tap (touchscreen on portrait, mouse on desktop) at each centre lands on that control. PASS (48/48).
- Desktop vs feat/portfolio: exact bounding rects of the bar controls, nav, #hall-bar and main compared in all 12
  room/mode combinations at 1280x800: 0 differences. Unchanged.
- Not covered by design: open jumbotron at 320 px (known, out of scope).

## 2. Sound (tests/e2e/m3f-sound.spec.ts, 6 tests per project)
AudioContext constructor and every source node start() are wrapped via an init script (no app change).
- Default off: 0 contexts on load, after a mouse press and a key, through the shots and the whole intro to the court;
  0 sound sources started. PASS.
- On before the first shot: one context, state running, the shot plays a sound. PASS.
- On then off before the first shot: shot is silent, no second context. PASS.
- On, off, on before the first shot: running, shot plays. PASS.
- During the intro: no context in the reveal; Sound toggle creates it (one press, also skips the reveal), off, on again
  runs, still one context. PASS.
- In a room: a press with sound off creates nothing; on creates and runs; off/on keeps one context. PASS.
- Limit: "later sounds play" is proven for the shot whoosh only; the landed sound and the muted-while-playing silence of an
  already-started sound are not separately asserted.

## 3. First-press hitch, hardware GPU (headless Chromium channel chromium, ANGLE Metal M1 Pro), fresh browser per run, 6 runs each
Press = real mouse down/up on the door 6 s after the canvas attached; worst rAF gap and longtask in the 1.5 s after.
| build | worst press frame | worst press long task | AudioContext created by the press |
| --- | --- | --- | --- |
| feat/portfolio (832b331) | 267 ms (runs: 267, 17, 17, 17, 17, 17) | 287 ms | yes, every run |
| M3-F branch | 17 ms (all 6) | 0 (all 6) | never |
Shot phase (click Shoot, 2.5 s): worst frame 50 ms / long task 50 ms (baseline), 50 ms / 59 ms (branch): same, not a press cost.
Honest caveat: the hitch showed in only 1 of 6 baseline runs here (earlier rounds saw 145-230 ms more often), so 6 runs
show the branch is not worse and shows 0 contexts, but not statistically that the hitch is gone; the zero-AudioContext
test is the stronger proof.

## 4. The tests can fail (run against feat/portfolio build in a temporary worktree, since removed)
10 red, 26 green on the baseline:
- m3f-room-bar, portrait, 6 motion-mode rooms: "motion overlaps jumbotron" (Motion 135,64 117x44 vs jumbotron 117,58 155x44).
  Desktop and simple mode stay green on the baseline, as expected (the bug was portrait motion only).
- m3f-sound, both projects: "default off" fails at "after a first press and a key": expected 0 contexts, got 1;
  "in a room" fails at "a press in a room with sound off": expected 0, got 1.
- The sound-on/off/on tests are green on the baseline by design (they test behaviour that must still work).

## 5. Standard checks
- lint: pass. typecheck: pass. unit: 39 files, 450 tests pass. build: pass.
- Entry JS gz: feat/portfolio 13,797 B, branch 13,812 B (+15 B); budget 200 KB.
- Full e2e: `caffeinate -is npx playwright test --workers=1`, port 4317 free beforehand and the build served was this worktree's:
  416 tests, 364 passed, 0 failed, 52 skipped (28.3 min). Skips explained:
  - 42 bot-playtest (needs BOT=1), 6 capture specs (wire-capture 4, wire1-capture 2; need CAPTURE_DIR),
  - 1 court-nav swipe test on desktop (portrait only by design),
  - 3 wire2-hardware tests on portrait (hardware GPU run is desktop-only by design).
- Browser console errors in the room captures: none.

## 6. Contact sheets (artifacts/m3-f-room-bar/)
contact-motion-390x844.png, contact-motion-1280x800.png, contact-simple-390x844.png, contact-simple-1280x800.png (raw/ has singles).
What I see:
- 390 motion: one clean row, Back to court / Motion On / Sound Off, with the room dropdown (Walk of Fame, Locker room, ...) centred
  on a second row and "In this room" bottom-left. No overlap in any room. Rooms are dark greyboxes (red carpet and three frames,
  locker room, film screen, jerseys, press podium, court).
- 1280 motion: layout as before, Back to court left, room menu centred, Motion and Sound right.
- Press room and Shoot-around deep links open the content panel over the room (a sheet on portrait, a side panel on desktop),
  showing [PLACEHOLDER] text; this is the existing behaviour Darian noticed, not part of M3-F.
- Simple 390: Back to court row, Motion/Sound row right-aligned, then the six-room grid, then content; nothing overlaps.

## Test notes
- Test infra: a symlinked node_modules breaks Playwright (two copies); the worktree needs a real copy of node_modules.
- Two bugs in my own first drafts of the tests (a link press navigating away before the check; the shoot button gone after a make)
  were fixed in the tests, not in src/.

---
# Retest at ca2c6dc (one-line Back to court, tighter bar at <= 400 px, gain cap in tests/ui/audio.test.ts)

Summary: PASS.

1. Narrow widths. m3f-room-bar.spec.ts now also runs motion mode at 344, 360 and 375 px (6 rooms each, portrait project) with the
   same checks plus an on-screen check (left >= 0, right <= viewport width). Portrait project: 30/30 pass at ca2c6dc.
   Red proof: the same spec against 05e8dbf's CSS (temporary worktree, removed): 9 of the 18 new tests fail
   (projects/work at 360 and 375, research/press/personal at 375, personal at 344, personal at 360; e.g. "back overlaps jumbotron in
   projects" with Back 101.8 x 53.2, i.e. wrapped to two lines, and the jumbotron at y 58). The reviewer's 375 and 360 case is caught.
   Note: at 344 only personal fails on the old CSS (label wrap depends on room name width); other 344 cases happened to fit before.
2. Front door and court at 344, 360, 375, 390 px vs feat/portfolio (bounding boxes of all visible links/buttons/hint, overlap and
   off-screen test): no overlaps and nothing off-screen at any of the 4 widths on the branch, on the door and on /court.
   feat/portfolio had one: at 344 px "Skip to the court" overlapped Motion (fixed by the branch). Sound ends at 336 px on a 344 px
   screen on the branch (8 px margin), 352/360, 367/375, 382/390: it is not clipped (screenshot checked).
   Pre-existing, unchanged: the "Swipe up to shoot" text sits partly behind the ball at 344 px on the door (same on feat/portfolio).
3. 1280x800 rooms: exact rects of bar controls, nav, #hall-bar and main in 12 room/mode combinations match feat/portfolio. 0 differences.
4. lint, typecheck, unit (39 files, 450 tests), build: pass. Entry JS gz 13,813 B (feat/portfolio 13,797 B).
   Full e2e (`caffeinate -is`, `--workers=1`): 452 tests, 382 passed, 0 failed, 70 skipped = the earlier 52 (bot-playtest 42,
   capture 6, court-nav desktop 1, wire2-hardware portrait 3) plus 18 new narrow-width tests skipped on the desktop project by design.
5. Contact sheets re-captured: contact-motion-390x844.png, contact-simple-390x844.png, contact-motion-375x812.png (new),
   and the 1280x800 sheets. At 375 and 390 every room shows one row (Back to court, Motion, Sound) with the room button centred below,
   no overlap, nothing clipped at the right edge. No console errors.

Hitch evidence, worded as the reviewer asks: the 6-run hardware comparison supports "this cause is removed" (the first press no
longer creates an AudioContext, and the one long frame/task of 267/287 ms seen in 1 of 6 baseline runs did not appear in 6 branch
runs). It does not support "the first press never hitches": other first-press costs are not ruled out, and the baseline hitch was
rare in this sample.
