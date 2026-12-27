# Progress

The lead updates this after every step. A new session reads it first and resumes from "Next".
Keep it short: current state, not history. Finished milestones collapse to one line.

## Now
- Milestone: M4 Walk of Fame. M3 done (Darian signed off 2026-12-26). Spec docs/specs/m4-walk-of-fame.md and ADR-004 approved by Darian 2026-12-26 (Texturina everywhere, Data in the centre frame).
  - Integration branch feature/m4-walk-of-fame (worktree ../Portfolio-wt-m4). Lanes branch from it and the lead merges them back: feature/m4-0-groundwork (scene-dev, ../Portfolio-wt-m4-scene), feature/m4-1-greybox (camera-dev, ../Portfolio-wt-m4-camera), feature/m4-4-court-row (ui-dev, ../Portfolio-wt-m4-ui).
  - 2026-12-26: all three lanes merged and wired in src/main.ts (8.7 s; full run, skip, back and interrupt played in headless Chromium). On the phone preview for Darian's timing notes; review running. camera-dev's branch is feature/m4-1-greybox-camera.
  - Darian's greybox notes, round 1 (2026-12-26, iPhone and desktop): the build-up is dramatic, "I like it a lot"; very smooth on the phone; feels good on desktop (so the desktop end pose stays).
    1. The three frames appear too suddenly after the dark.
    2. The black is a little too long (but OK).
    3. On the phone it reads as a straight zoom to the frames. Darian wants a walk down the red carpet with the flags passing left and right, showing what they have built, before it settles.
    4. Sound will help: it is M4-5, in this milestone.
    Round 2 is with scene-dev (banner placement, frames dark until their light) and camera-dev (phone walk, shorter black).
    Project names on the flags: yes (Darian 2026-12-26, placeholders are fine, final revision later). Exception written into CLAUDE.md.
    Round 2 merged and on the phone preview: 8.8 s, a real walk on phones, black 0.32 s measured. Darian: "everything looks okay so far", less black, more walking. Go on to M4-2 (scene-dev) and M4-3 (ui-dev).
    Darian on round 2 (2026-12-26): "way better, move on". Walk-in timing approved.
    M4-2 (dress), M4-3 (vault, labels, Royal HTML) and M4-5 (sound) are merged and on the phone preview (2026-12-26). Running: scene-dev look round 2 (deep red columns, warmer frames, metal gold) and a pre-warm of the hall (first-visit black 0.85 s at 4x CPU, target 0.45). Then: review, test-runner (new e2e, court-nav update, one full e2e, report and sheets), PR, Darian. M4-6 pattern after the look is approved.
    Look approved (Darian 2026-12-26): "everything looks good, everything is smooth, great work, we can move on". Frames, final wish: an icon inside each frame for its category, and the name on a plaque below it (ui-dev, feature/m4-3c-frame-names). Darian felt the first load as slow "on the court after I clicked Walk of Fame". Confirmed: a tap within about 1 s of the court appearing freezes for 0.8 to 0.9 s at 4x CPU while the hall is built in one block. Being fixed before the PR (scene-dev, feature/m4-2b-staged-build), no longer an M6 item. M4-6 pattern started (camera-dev).
    M4-6 merged: src/paths/_template.ts (approach + buildWalkIn); the Walk of Fame is rebuilt on it and unchanged.
    M5 decision for Darian: length of the other walk-ins. The PRD's 4 s does not fit a smooth turn-and-fly for the side tunnels (approach alone: locker 3.5 to 4.2 s, press 3.0 to 3.5, film 2.8 to 4.2). Lead recommends about 6 s in total.
    Look round 2 and the pre-warm are merged: first-visit black 0.32 s at 4x CPU. Final review running. M6: building the hall blocks the court for about 0.8 s at 4x CPU, right after the court settles (ensureBuilt in hall.ts); build it in stages.
    Final review (2026-12-26): three must-fixes. Skip on a slow load is fixed (lead); lost keyboard focus and the sound code in the entry chunk are with ui-dev, together with engraved frame names. After that: preview, PR, Darian's eye test and merge.
    Can wait (review): hall textures are painted 2 to 3 times (projects.ts, wait for the tier first); an interrupted pre-warm runs again during `turn`; a hall chunk that fails after the visitor has left still drops the site to simple mode; no unit tests for the walk-in wiring in main.ts.
    Icons and plaques approved (Darian 2026-12-26: "pretty good for now, we can move on"). Only the first-tap freeze and the WebGPU pre-warm errors are left (scene-dev, feature/m4-2b-staged-build), then the PR.
    All merged into feature/m4-walk-of-fame, last review passed, PR opened. Report: artifacts/m4-walk-of-fame/report.md.
    Next session, first small fixes (review, can wait): `await` the court build in hall.ts:520 so a failure falls back to simple mode; double font wait on an early tap; repeated `interrupted` event cancels sound cleanup; skip before the paths chunk loads shows the court; main 3D chunk 0.6 KB over its M4 limit.
    Then M5: walk-in length for the other rooms (about 6 s recommended, not answered), a treatment and theme per room, write the hall-director skill, press room and shoot-around must show the place before the panel.
    Tell Darian to /clear and paste the lead prompt again once the M4 PR is merged and the gate is signed off, not before.
    Content waits for Darian ("let's not worry about the text for now, will revise later, I need time to complete what I want to show"). Do not ask about text or categories until they bring it up, at the latest in M7. Until then Munch and moodscapist have no category and no frame leads to them.
  - Weak spots to raise with Darian: frames look small at `end` on desktop (needs its own desktop end pose); the last second barely moves; the tunnel is only four strips (red walls in M4-2).
  - tests/e2e/court-nav.spec.ts:66-75 needs the new desktop row values (test-runner).
  - Then the lead wires src/main.ts, refreshes the phone preview and STOPS for Darian's timing notes. One PR at the greybox, one at the finished look.
- Style decision (Darian 2026-12-26, mockups in artifacts/style-mockups/, not in git):
  - Walk of Fame = mockup A, Royal (red, gold), but brighter, more welcoming, better lit, and it must suit the walk-in animation.
  - Every room gets its own colours and theme. Red and gold stay out of the court.
  - The court keeps its current look for now. On desktop, its buttons take mockup B's layout: one row along the bottom.
  - Not decided: the phone button layout, the court's lettering, "Hall of Fame" and "Darian Wong" lettering on the court. Leave all as they are.
  - Clarity is a goal (Darian 2026-12-26): what the site shows must be clear, and clickable things must look clickable. Darian wants the frames to glow a little, and asked if the side banners should be clickable and how many projects to show, "the biggest things". Fine polish in M6.
    - Decided (Darian 2026-12-26): the banners are not clickable; the three frames are the way in, and each opens a pop-up "vault" to browse what is in it. Keep it simple on phones. Frames glow softly (M4-2).
    - Munch and moodscapist have no category, so no frame leads to them. Decide where they appear.
  - `hall-director` skill: write it once the Walk of Fame pattern is approved, so it records what worked.

## Next
1. Skill wave 2 installed 2026-12-24 on feature/m3-0-kickoff: game-feel, camera-systems, threejs-debug-profiler,
   threejs-qa-release (refs only). Declined: input-systems, skill-creator (use built-in), motiscope. PR open.
2. M3 specs via spec-writer (scene-dev shot + 2D front door; camera-dev court load, net crossfade, reveal;
   ui-dev input, audio, skip, mute), folding in the carry-forwards below. STOP for approval.
3. Carry to M3: the front door (2D canvas hoop, score one basket to unlock, dramatic reveal) replaces the
   placeholder; popstate to `/` in motion goes to frontDoor (decide); shot module emits `shot:made`.
4. Carry to M6: 3D chunk ~237 KB gz (lazy bloom, split three core) + a CI size ceiling on it; scene init
   TBT on phones (split init); work room dark, tunnel legibility (look rounds).
   Carry to M3 scene-dev: resize() redraws one frame when paused (exhibit open + phone rotation shows black).
   Known flake: wire-capture simple-mode run failed once together with the motion run; watch it.
5. Carry-forwards from the 3D craft research (Darian approved 2026-12-24):
   - M3 camera-dev spec: camera damping is a hard rule (eased toward a target each frame, never set from
     jumpy values; no `linear` easing on anything with weight).
   - M3 type look pass with Darian (front door is the first impression; still system fonts).
   - M3/M4 scene-dev: merged grain + vignette as a TSL node in the existing pipeline, tier-gated
     (not pmndrs postprocessing: WebGL-only).
   - M4 hall-director skill + treatment template: shot sheet per beat (1.5-4 s; movement, light, camera, sound).
   - M4: banned defaults in CLAUDE.md (linear easing, flat ambient-only light, static camera, scale(0) entrances).
   - M4-M6 look rounds: one key light per room, rest falls to shadow (fixes dark work room, tunnel legibility).

## Resume here (2026-12-25)
- Merged: #18 (M3-W1), #19 (M3-N court nav), #20 (M3-L lighting spec + folder guard fix), #21 (M3-W2 intro), #22 (M3-F), #23 (M3-L court look, 2026-12-26).
- Now: M3 gate audit (perf-auditor, worktree ../Portfolio-wt-m3-gate, branch feature/m3-gate). It must also explain the rare one-frame hitches listed in PR #23. Then: fixes, Darian's M3 sign-off, 2-3 style mockups, M4.
- Pace (Darian 2026-12-26: "push faster and do more testing later, finalize features first"), until M6:
  - Each task: lint, typecheck, unit tests, build, only the browser tests for what changed, one look at captures, one review. No perf loops.
  - No full e2e at the M4 gate either (Darian 2026-12-26: "can't I do the eye test, then we merge? We can always have test cases to run later"). Darian's eye test on the phone plus unit tests, targeted browser checks and one review are the gate. The full e2e runs in M6, before launch at the latest.
  - e2e debt: tests/e2e/court-nav.spec.ts:66-75 expects the old desktop buttons and will fail; new e2e for the walk-in, skip, back, vault and labels are not written yet.
  - Deferred to M6: the one-frame hitch hunt (PR #23), frame rates, desktop Lighthouse, real-phone measurements.
- M3 gate audit done (short form, artifacts/perf/2026-12-26-report.md): all measured budgets pass, accessibility 100 on all 27 routes in simple mode, nothing blocks the gate. Full e2e was clean at c4c72c4, the code merged in #23. Darian signed off M3 on 2026-12-26.
  - Fix with the style build: exhibit titles too faint in motion mode on 12 pages (contrast 1.8 to 2.1, needs 3); desktop /work layout shift 0.081 of 0.1 (reserve the nav width); favicon.
  - M6, scene-dev: build the bloom pipeline before the first warmDraw slice (one traced 900 ms frame while aiming). Intro hitches of similar size also occur on fa928e4, so they predate the court look.
  - Open: does the 200 KB JS budget cover a /court deep link (276 KB)? It is written for the shot, so treated as not covered.
- Style mockups started 2026-12-26 alongside the short M3 audit: artifacts/style-mockups/ in ../Portfolio-wt-m3-gate.
- Older rule, replaced by Pace above: full e2e before every PR; CI doesn't run it. #19 merged with 2 outdated e2e tests failing (now updated).
- M3-L court look, round 1 = lighting, spec docs/specs/m3-l-court-look.md: lanes feature/m3-l-scene (scene-dev) and feature/m3-l-camera (camera-dev), worktrees ../Portfolio-wt-m3-l-{scene,camera}. Both start from the lead's `'crowd'` commit; camera-dev's first commit adds the channel in src/paths/track.ts and scene-dev merges it. test-runner captures round 0 on feat/portfolio. Measure the vignette pass on medium/low plus beams on a phone. Run full e2e before every PR with `caffeinate -is` and `--workers=1`.
  - Round 1 (da2c269) shown to Darian 2026-12-26: "way better", lighting is heading the right way. Captures: feature/m3-l-tests, artifacts/m3-l-court-look/round-1/. 3D chunk +6.1 KB of 8.
  - Check 10 decided (Darian 2026-12-26): the Film room tunnel stays behind the camera at `end`; its button is the way in. Side signs out of frame at 390x844 too.
  - Look frozen at 63648c7 on feature/m3-l-scene (both lanes merged): hoops with nets, real tunnel corridors, crowd as people, jumbotron frame, less grain. Darian 2026-12-26: "Ready to move on". 3D chunk +6.6 KB of 8. In test, then review, then one PR for both lanes from feature/m3-l-scene.
  - Don't merge or push feature/m3-l-tests: it holds 240 MB of raw captures. Only the script and compressed contact sheets go in the PR.
  - Review (2026-12-26): round 1 failed on streaking grain and missing court lines, round 2 passed at d0832b3. Intro stall fixed by warming everything behind the door. Next: one full e2e, the PR, Darian merges, then the perf + accessibility audit and the M3 gate.
  - 3D chunk is +7.06 KB of 8, so M4 needs its own budget. Low tier: 50 of 60 draw calls.
  - Before anything calls `setQuality` (scene-dev): a switch on a visible court goes blank while it compiles, and a /court deep link never warms.
  - Small, later: `forceWebGL` read from the live URL (hall.ts); stale numbers in src/paths comments; "Seconds" comment in lighting.ts:22; warmup.test.ts needs an afterEach reset, and its re-warm test must not call warmUp itself; e2e for /court, then `/`, then Skip during warm-up; unit test for the court lines.
  - Later look ideas (M6): corridor texture, dimmer press corridor, crowd rim light, rounder hoop pole, phone view shows no side tunnels.
  - Darian tried the frozen look on the phone preview (2026-12-26): "Better, look good to me", move on. No stutter or heat reported, but not measured.
- Court to room, every room (Darian 2026-12-26): the camera always turns and moves into that room's tunnel as one smooth move, also when the tunnel is out of frame at `end` (Film room behind the camera; side tunnels on phones). M4 builds the pattern on the Walk of Fame, M5 applies it to the others.
- For the M4 Walk of Fame treatment (Darian 2026-12-26): from the court, a quick turn towards the tunnel, then a zoom into it, dramatic and flowing smoothly like 2K MyCareer. No hard cut between court and room. Draft treatment: docs/walkins/walk-of-fame/treatment.md (Darian 2026-12-26: more grand, royal; under 9 s for this walk-in, cut later). M4 start: amend the PRD's 4 s rule for it.
- Then: perf audit, M3 gate. The five-friends test moved to M6 (Darian 2026-12-26). Darian's own verdict in a friend's voice, not a real test: "nothing here at all yet, good concept, but looks like low budget 2d game". So M3-L and M4 must add depth: light, shadow, materials, real detail. Until M6, ask Darian to judge looks only for M3-L, the style mockups and M4.
- Style decision before M4 (Darian approved 2026-12-25): after the M3 gate and before any M4 spec or build, show Darian 2-3 mockups of one room plus the court buttons, at phone and desktop size. Darian picks the direction for fonts, colours, button style and lettering on objects; record it as an ADR. M4 and M5 build to it. The full UI/UX revamp stays in M6.
  - References from Darian (2026-12-25, NBA 2K; likes the vibe, direction not decided; also likes how dramatic the current look is). Local only in the main checkout's artifacts/style-refs/ (not ours to commit): locker room (warm wood lockers, name plates, hung numbered jerseys, neon lettering), night plaza (lit signs per destination, big screens, floor plaques in a ring), press conference (table with mics, repeating logo backdrop, answer choices as a menu). Take the mood, not the logos, players or brand marks.
- For M5 (Darian 2026-12-25, after trying #21): the Press room and Shoot-around buttons open an info panel right away (`PANEL_ROOMS` in src/ui/panel.ts) instead of showing the place. M5 press room and shoot-around must show the place first.
- Before the court gets its first sound: src/audio/audio.ts should also start audio on the switch from simple mode to motion when Sound is on (silent until the next press today).
- Phone preview for Darian: `npm run build && npx vite preview --host --port 4180 --strictPort --bypass-lock`, then https://<Mac LAN IP>:4180/ (self-signed cert).
- Worktrees safe to remove when convenient: ../Portfolio-wt-m3-{a,b,c,n,l-spec,w2-scene,w2-camera}, ../Portfolio-wt-m2-{b,u}.

### M3-F spec (ui-dev, branch feature/m3-f-room-bar, files: src/ui/, tests/ui/)
1. In rooms at 390x844, Back to court, Motion, Sound and the collapsed jumbotron button never overlap; every control is >=44 px and tappable.
2. Fix by layout only (CSS in src/ui/hall.css, or reorder bar markup); no new controls, no label changes.
3. Delete the unused TAP_PX export in src/input/courtSwipe.ts; tests/ui/dom.test.ts asserts courtSwipe.ts has no imports.
4. Desktop 1280x800 room layout unchanged.
5. Done when: lint + typecheck + tests pass; test-runner's bounding-box overlap check passes in rooms at both viewports; room contact sheets in artifacts/m3-f-room-bar/.

### M3-W2 spec v2 (rewritten after two failed reviews; approved by Darian 2026-12-25. Lead: src/main.ts; scene-dev: src/scene/hall.ts; test-runner: tests/e2e/)
Built and reviewed, keep as is: the intro after the make, skip armed from the first moment of the reveal, stale runs can't move the camera, the scene paused until its place is ready, deep links and simple mode without an intro, harness reset.
1. **One press, one meaning.** Any input during the reveal skips to the court. If the press starts on a visible control (Motion, Sound, Skip), that control also does its own job. A press anywhere else only skips, and never activates something that appeared under it. The next press always works. Holds for mouse, touch, keyboard and screen-reader taps, and on a phone slow enough to deliver the click late.
2. **Nothing draws while shaders compile.** On every quality tier, renderNow waits for the warm-up and the render loop skips frames until it ends. The door comes off only after a real court frame is on the canvas. There is never more than one door: going back to `/` before the court has loaded replaces a held door (fails 5 of 8 runs today, wire1-door.spec.ts:253).
3. **Tests that can fail.** Court within 1 s of a skip, for real pointer, key and wheel. Motion and Sound tapped and clicked mid-reveal both skip and toggle. Skip during warm-up at quality=high never shows an empty canvas. A unit test for item 2.
4. **Done when:** lint, typecheck, unit tests, build and size pass; the full e2e suite passes in one run with the Mac awake (caffeinate -is), with every skipped group explained; review passes; Darian tries the intro on their phone before merging.

## Tasks in this milestone
| ID | Task | Owner | Branch | Status |
| --- | --- | --- | --- | --- |
| M3-0 | Wave 2 skills + contracts + harness pages | lead | feature/m3-0-contracts | merged PR #13, #14 |
| M3-A | Shot outcome + 2D front door | scene-dev | feature/m3-a-shot | merged PR #16 |
| M3-C | Input, audio, skip, mute | ui-dev | feature/m3-c-input-audio | merged PR #15 |
| M3-W1 | Wire front door + input + audio; bot playtest | lead + test-runner | feature/m3-wire-1 | merged PR #18 |
| M3-B | Court load, net crossfade, reveal | camera-dev (opus) | feature/m3-b-reveal | merged PR #17 |
| M3-W2 | Wire playIntro, skip, full captures | lead | feature/m3-wire-2 | merged PR #21 |
| M3-N | Court nav: on-screen destination buttons + swipe/arrows instead of the dropdown (Darian phone test 2026-12-24) | ui-dev | feature/m3-n-court-nav | spec approved (Rafters top, Press bottom row, flick); merged PR #19 |
| M3-L | (start: lead adds 'crowd' to RevealLight + camera-dev adds its channel in src/paths/track.ts LIGHT_CHANNELS, after B merges) Court look round (Darian 2026-12-24): key light + shadow and grain/vignette pulled forward from M4 for the court only; floor material and markings; reveal end-frame tuning; notes as one note, one parameter | scene-dev, camera-dev | feature/m3-l-court-look | round 1 building |

## Decisions
- Features first, polish in M6 (Darian 2026-12-25). Until then fix only what blocks people; looks-rough items go on the M6 list below.
- Hosting waits until M7 (Darian 2026-12-25). Cloudflare recommended; Darian plans his own domain.
- M3-L lighting additions approved, merged in #20 (Darian 2026-12-25). No more reference images coming.

### M6 list: UI/UX revamp session (Darian 2026-12-25; start M6 with it, research and mockups before code)
- Fonts and text sizes (still system fonts); phone layout, spacing and button placement as one pass.
- Buttons around the court look unpleasant and aren't intuitive enough: rethink the whole set (court nav, Back, Motion, Sound, Skip, jumbotron).
- Objects carry no lettering, e.g. the rafters jerseys. Needs a decision: short prop lettering vs the CLAUDE.md rule that exhibit text is never drawn in the canvas.
- 320 px wide rooms: the open jumbotron overlaps Back to court.
- ADR-003 Dark to crowd accepted (Darian 2026-12-24): dark gym shot -> lit full arena for career rooms -> alone again for personal interests (M5). Crowd: silhouettes lower bowl + phone lights upper, gentle sway, full house at end. PRD amended.
- Wire-2 follow-ups from M3-W1 review: first renderNow behind the door compiles shaders (possible stutter while aiming) - compile async or warm up.
- Wire-2 follow-ups from M3-B review: skip during hold before scene resolves fades door over an empty canvas (keep door opaque until attach, or test 'skip at hold on 3G'); harness maxFrameMs reset; recheck one-off 216 ms stall.
- Wire step 1 todo: e2e for popstate to `/` after make stays on court (URL `/`); swipe surface = canvas only; bot needs realistic swipe timing (instant flicks cancel);
  tell camera-dev followThrough(1) ends very dark (dim 0.45, ball visible), setLightLevel while paused doesn't redraw;
  look rounds: FOLLOW_DIM_MAX brightness;
  quick shot (Enter/click, power 0.65) kept as an a11y path, likely a one-click make (tell Darian).
- M3 (Darian 2026-12-24): specs approved. Back to `/` after the make stays on the court; type look pass at
  the M3 gate; forgiving shot (~75% first try, >=95% within three); jumbotron flicker >=1 s; intro ~4.6 s;
  ghost arc + hint after five misses; synth sounds now, CC0 in M6, 0.25 volume, starts muted (stricter
  than PRD FR-20, Darian's call).
- M3-0 lead deviation: setLightLevel lives in `SceneLighting` (not SceneApi) so M2 scene code keeps
  typechecking; scene-dev implements it on HallScene in M3-A; SceneApi extends it in the wire step.
- Stay in this repo. Integration branch is feat/portfolio (acts as main for the build).
- Task branches: feature/<milestone>-<task> (e.g. feature/m1-1-scaffold), cut from feat/portfolio,
  PRs target feat/portfolio. Darian reviews and merges per milestone in batches; agents never merge.
- Skill installs: lead reads each skill, Darian gives an explicit yes, then lead copies the reviewed
  commit into .claude/skills/ and pins it.
- Setup commits made and feat/portfolio pushed 2026-12-19 (Darian: "start now").
- Content: PRD placeholders as-is (rookie jersey no chip, SFU Surge etc.); final content sweep in M7.
- M1-4: CC0 GLB allowed; phone model asked at test time. Spike branches feature/m1-4-spike-webgpu
  and -webgl stay local-only, unmerged and unpushed (Darian 2026-12-20); do not delete.
- Debug hook: dev and local preview builds only, not production.
- Preview: local HTTPS via @vitejs/plugin-basic-ssl (`npm run preview -- --host`), phone on same
  Wi-Fi. No Cloudflare in M1; hosting is decided last (M7). Fold into M1-1/M1-4 specs.
- ADR-002 design direction "Lights on for one" accepted 2026-12-19 with all three proposals
  (locker violet, jersey-twill titles, chip scheme). RoomPalette type added to M1-2 contracts.

- M2 lead decisions: `/` and `/court` have no aria-current; from the court Film is out of frame and at
  390x844 the west/east tunnel signs too (jumbotron covers navigation; reworked in walk-ins/look rounds).
  Darian 2026-12-24: accept Film unclickable from the court for M2 (option a); improve UX later.

## Done
- M1 Scaffold: scaffold, contracts, content schema, ADR-001 (WebGPU + TSL), ADR-002 (PR #1-#5). Gate approved 2026-12-20.
- M2 Skeleton: contracts, content/prerender, state/UI, primitive scene, UI fixes, wiring (PR #7-#12). All checks
  green; simple + motion a11y 100; Darian's phone check. Gate approved 2026-12-24.

## Notes for the next session
- Docs still say `main` and `<milestone>/<task>` branches; the decisions above override that.
- playwright-cli's SKILL.md suggests `npm install -g @playwright/cli`; use the local devDependency
  (`npx playwright cli`) instead, no global installs.
- impeccable (hooks unregistered, keep off) and emil-design-eng are extra skills, not in the plan.
- Run commands in worktrees via subshells `(cd W && ...)`; a bare `cd` moves the session (and agents) there.
- Browser checks headless only. Verify agents' test counts yourself (M1-3 reported 8/0, was 8/52).
- E2E uses port 4317 and dist-e2e/ via HALL_OUT_DIR; preview has a clean-URL middleware (merged with M1-3). appType mpa: M2 router must not rely on SPA fallback in dev.
