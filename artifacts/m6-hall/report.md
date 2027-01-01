# m6-hall check (feature/m5-d-popup, tip eb3e634, debug build dist-m6-last)

Summary: PASS, with one known headless limit (wire2-hardware:171, desktop). No product bug found.

## Failures first
- wire2-hardware.spec.ts:171 (desktop) "skip while the warm-up is held ...": fails with "the ... reference is black: the reference page did not draw" (Expected > 10, Received 0). It fails the same way on origin/feat/portfolio 8f796b9 (built into dist-fp2, run the same way), so it is not new. Class: headless limit (canvas readback of the reference page in headless Chromium). Test not changed.
- The other 6 of the 7 earlier failures all pass awake (load about 4): court-nav:44, wire2-intro:105 (both weak-skip cases), :138, :268, :335 (CLS 0), both sizes where they apply. The earlier failures were from the Mac sleeping.
- Not testable locally: the preview serves index.html for unknown paths, so the host 404 rule is not exercised. 404.html itself passed (below).

## Checks on eb3e634 (lint, types, unit)
- npm run lint, npm run typecheck: clean. npm run test: 116 files, 1930 tests passed. Build OK, 37 route pages.

## /projects (tests/e2e/m5b2-checks.mjs projects), all with 0 console errors
Desk high, desk medium, phone low, desk high with WebGL 2 forced, phone low with WebGL 2 forced:
- Way in by menu and by tunnel tap: walk-in to room in 8.77 to 8.85 s.
- Deep link /projects: room, canvas present, no walk-in.
- Seek every label (turn, pull, tunnel, hold, hit, glide, crown, end): each is walkIn:projects, end is court.
- Skip at 2 s and 5.5 s: lands in the room in 7 to 37 ms, URL /projects.
- Back: returns to /court; browser Back mid-moment returns to /court.
- Reduced motion: room at about 2.4 s, no walk-in. Simple mode: no canvas, h1 Hall of Fame, three frames plus Munch and moodscapist, Back to court.
- Rotation keeps the room. Desk high: the three frame links have real boxes (92x125, 105x148, 92x125) and a matching HTML link list.
Note: the body text in simple mode shows the word PLACEHOLDER on the two unplaced exhibits; that is story content, not a head.

## Earlier checks on dist-m6-final (tip 6dcb2e6, unchanged in these respects)
- Cases inert: hand cursor only near frames; 59 and 45 clicks or taps elsewhere: no navigation, no dialog, no focus move (four phone taps hit the real Hall menu button). Three frames open. Tab order unchanged, no case or canvas stop.
- No pop: trophies.glb normal, 3 s slow and blocked, on walk-in and direct link: largest change after arrival 1.5 to 1.8 times median in all six runs (frames only 130 px wide, so limited sensitivity), 0 errors.
- 404.html scripts off at 390, 320, 1280: readable, no sideways scroll, 7 of 7 links. Scripts on: unchanged text, no canvas, axe 0. Links 200.
- 38 pages: one description each, 4 og tags, no PLACEHOLDER in any head. _headers and 404.html in dist-m6-final and in the production build. Production build has no __hall.
- axe /projects motion and simple, desk and phone: 0 A/AA (one best-practice "region" note).
- m3l-look spec (includes check 4, no on-screen pipeline in walk-in), on dist-m6-last: 16 passed.
- Full suite on dist-m6-final: 440 passed, 85 skipped, 7 failed (the 7 above; reruns above).

## Sizes (dist-m6-last)
- JS before the shot is playable: index chunk only, 20.5 KB gz (the door is 2D; scene 264 KB gz loads in the background). Even index + paths (40.2) + pages (21.0) is 81.7 KB. Budget 200 KB: pass.
- Room assets: assets/hall 28 KB (trophies.glb 26.7 KB); projects chunk 9.3 KB gz. Budget 1.5 MB: pass.

## Test script changes (uncommitted before this commit)
- tests/e2e/m5b2-checks.mjs: accepts a third room, projects (one look left from the hoop; the way-in tap uses the screen centre for every room except personal). Reason: reuse the press/personal matrix for the Hall of Fame room.
- tests/e2e/m6-hall-checks.mjs (new): parts cases, nopop, n404, axe for the checks above. The nopop part measures frame-to-frame change in a low-res screencast.
- playwright.m6.config.ts is not committed.

## Contact sheets
None this round; the room sheet is in the lead's commit 6dcb2e6.
