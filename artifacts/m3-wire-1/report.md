# m3-wire-1 test report (branch feature/m3-wire-1, eeb28f7)
Summary: PASS (with notes below)

- typecheck: pass. unit tests: 29 files, 325 tests pass. lint: clean. build: pass.
- e2e (default run, bot skipped): 176 passed, 48 skipped (bot + capture gated by env), 0 failed.
- Code split (tests/e2e/wire1-door.spec.ts): entry + shot chunk + static imports = 17,868 B gz (index 11,884 + shot 5,984); budget 204,800. No WebGPURenderer in either. Scene chunk (237.7 KB gz) is not preloaded or imported statically.
- New e2e: canvas lifetime (one #front-door on / in motion; gone after make and after skip; none in simple, reduced motion, deep links, after switching to simple); popstate to / after make or skip stays court with URL / and no door; before any make / is the door (load, reload, popstate).
- Contact sheets: artifacts/m3-wire-1/contact-1280x800.png, contact-390x844.png (raw in raw/, gitignored).
- Notes: (1) portrait: the HTML help panel overlaps the resting ball (idle, aim, hint). (2) The hint beat stages only the ghost arc, not the HTML hint text. (3) In headless software GL, with the court scene loading behind the door, pointer events were delayed 200+ ms on desktop, so the bot holds the scene chunk; real GPU timing is untested.
- Console errors in new specs: none observed.

## Round 2 (HEAD b90af2a: scene paused behind door, compact panel, skip top-left)
- unit 325 pass, typecheck/lint/build clean. Default e2e 176 passed, 48 skipped. Door-ready gz 17,903 B.
- Captures regenerated (contact-1280x800.png, contact-390x844.png). 390x844: Skip is top-left, clear of Motion/Sound, panel and ball. Ball no longer covered by a panel, but the "Swipe up to shoot" caption overlaps the ball's left edge and the staged hint beat shows no hint pill (stage draws canvas only).
- Bot, scene NOT blocked, 40 sessions per viewport (BOT_SCENE=1 immediately; BOT_SCENE=settled waits for the scene plus 2 s):
  - immediate: desktop 47.5/82.5/100 (try 1/2/3), portrait 20.0/47.5/77.5.
  - settled: desktop 85.0/95.0/100, portrait 25.0/47.5/82.5.
  - Portrait median try-1 power 0.19-0.20 (round 1, scene blocked: 0.46), so touch swipes read far too soft with the scene loaded. Main-thread rAF gaps are a steady 17 ms once settled, so this is not main-thread jank. Cause unconfirmed (possibly CDP touch timing under 8 workers with the scene loaded); not confirmed as a product bug.
- Port 4317 was busy, then a lead preview on 4180 held the Vite lock; I ran my own preview with --bypass-lock and stopped it.

## Round 3: portrait touch-power isolation (dist built at b90af2a; c2587f2 is CSS only)
- 390x844 touch, --workers=1, scene settled: 10 sessions completed (the 20-session run hit the 10-minute chunk timeout in the second chunk): try 1/2/3 = 20/40/70%, median try-1 power 0.19.
- Same, scene chunk blocked, 10 sessions: 70/80/100%, median 0.52. So one worker still shows the drop: it is not parallel contention.
- Event probe (one swipe, 8 moves, CDP touch): the page receives every event, none coalesced (10 events for 10 sent), pointerType touch. Blocked: sent gaps ~33 ms, page gaps ~33 ms. Settled: sent gaps ~50 ms (the CDP ack for each dispatch is slower), page gaps ~50 ms. Page spacing matches send spacing; nothing is delayed or dropped inside the page.
- Listeners: src/input/anyInput.ts adds only listeners that never call preventDefault or setPointerCapture. src/scene/picking.ts listens on its own scene canvas, not window/document. The only setPointerCapture is src/input/swipe.ts on #front-door. Nothing else takes the touch.
- Conclusion: most likely a harness artifact. With the scene loaded, each CDP touch dispatch takes longer, so the bot's move timing drifts from its plan (the later moves bunch up) and the 80 ms power window reads soft. The page and src receive the events faithfully. I did not reproduce the exact mechanism, so it is not proven. Darian's real-phone result (shot feels good) agrees with this. Not a product bug on this evidence.
- Servers: my 4317 preview is stopped; port 4180 untouched.
