# Progress

The lead updates this after every step. A new session reads it first and resumes from "Resume here".
Keep it short: current state, not history. Finished milestones collapse to one line.

## Now (2027-01-01)
- PRs 26 to 29 are merged into feat/portfolio. Darian approved the golden-hour look (draft 7) and asked for it end to end.
- **M6-B, `feature/portfolio-vibes`** (spec m6-b-vibes.md, ADR-005): built, checked (artifacts/m6-b/report.md) and reviewed twice. Its PR to feat/portfolio waits for
  Darian's merge. Open: Darian's yes to 6 KB instead of 5 for Shoot Around (it is 5.6).
- Lettering is made clear with paint (deeper cloth, plates a step away from their ink), never with a contrast boost over words: that showed as halos.
- The scene chunk is at its limit (269.0 of 269 kB gzip): split before adding anything to the court.
- Repeat visits keep the full walk-ins. The resume comes later. Nothing is deleted while developing; one clean-up at the end with Darian.
- **Next:** Cloudflare Pages (production branch feat/portfolio, `npm run build`, output `dist`, Node 22), connected by Darian; then content from the
  filled-in template, the rest of docs/ux-check-2026-12-29.md, and launch items (noindex off, share picture, own domain).

## State (2026-12-28, night)
- PRs 26 (round court) and 27 (The Retirement) are merged by Darian.
- `feature/m5-d-popup` holds Press Conference, Shoot Around, the centre pop-up, the new names and the jersey fix. Final recheck and
  review round 2 are running. It goes up as two clean branches on top of feat/portfolio: rooms (tree of 4b70e27 plus the later room
  fixes, or one combined PR if they cannot be split cleanly), then pop-up. Its own history holds fe78831: never push it as it is.
- Darian has a content template to fill in on their Mac; the stories are written in one pass when it is back.
- Next: Hall of Fame room (brighter, glass cases as decoration only, not clickable, empty places for later certifications),
  picture first for approval; then the other rooms one by one; then Cloudflare.
- Run browser checks under `caffeinate -i`: the Mac sleeps when idle and freezes them.

### Small items from review round 2 (both parts passed; for the polish pass)
- hall.ts setLightLevel order: on a skip the reveal lights reach 0 before shoot:key reaches 1, so a swap can start in that call.
- hall.ts prepareRoom('personal'): wait for quiet() again between the chunk download and its compile.
- router.ts and panel.ts: list, Back, Forward, list, link still leaves one dead Back press.
- hall-swap-table.test.ts: add "skip during the dip" and "turn during the dip" rows.
- press.ts: reporters built after dispose are never freed.
- Budgets: the scene chunk is 268.3 KB of 269 and Shoot Around 4.99 KB of 5. Split the scene chunk before adding to the court.

## Direction from Darian (2026-12-28, evening)
Proposed as a numbered plan; Darian's go-ahead on the whole plan is still awaited. Nothing below is built yet.
- **Names:** the site becomes "MyCareer" (was Hall of Fame); the projects room becomes "Hall of Fame" (was Walk of Fame). Change both together.
- **Room titles:** no visible title over a room, the dropdown has it; keep the heading for screen readers.
- **Exhibit pop-up:** centred, the room dimmed behind it, slightly see-through, frame and colours of its room, same layout in every room. Darian's status-window picture is watermarked: feel only, draw our own.
- **Hall of Fame room:** glass cases with medals or achievements left and right; brighter, cheerful, glorious. Only real achievements (asked Darian for them); project trophies may fill the rest.
- **Blender, room by room**, one at a time, each with a phone preview.
- **After that:** content (every story is still a placeholder), hosting on Cloudflare with Darian's own domain, repeated speed and reload tests.
- **Delete nothing while developing**; one clean-up at the end, with Darian.
- **PRs:** both wait on the models race found in the final review (dressTick runs during the first compile). The Retirement's PR needs a new clean branch without the frames of fe78831; the repo is public. Old branches stay as they are.

## Resume here (2026-12-28, 17:30 MST)
Agents stopped on the usage limit (lifts 18:10 Vancouver, 19:10 MST). Nothing pushed yet. Darian approved the court, the tunnels, The Retirement and its sound, and asked for both PRs plus Press Conference and Shoot Around.

**1. One blocker for both PRs** (scene-dev, ../Portfolio-wt-m5c-scene, branch feature/m5-c-scene, uncommitted test tests/scene/hall-dress.test.ts fails 2 of 3 as it should). On a phone's direct link (/court), coded shapes stay visible under the Blender models: doubled jersey edges, dashes and stripes beside the tunnels. Cause, read in the code and matched by the test: init runs `initWarm = warmOnce(...)` on coarse low-tier screens; `courtCovered()` in src/scene/hall.ts only checks `warming`, so models swap in during it, and `warmOnce`'s `finally` (and warmDraw's) sets every collected part visible again, the hidden coded ones too. Fix: no swap while `initWarm` runs either, a `swapper.check()` when it ends, and a restore that never shows a shape a model has replaced.
**2. Then:** merge into feature/m5-c, then into feature/m5-b-rafters (hall.ts: keep `REVEAL_LIGHTS.every(full)`). Rerun wire2-round2 on portrait (skip vs direct link was 1.05 to 1.7%, limit 1%; the crowd's own movement is at most 0.7%). Look at jerseys and Film Study by direct link on a phone. Retake artifacts/m5-b1/sheet-*.jpg: their last frame shows the court, not the room.
**3. Before pushing feature/m5-b-rafters or feature/m5-b2-rooms:** commit fe78831 holds 1,258 raw frames (59 MB) under artifacts/m5-c/flash-* and flow*. Take them out of the unpushed history while no agent works on those branches; keep backup refs.
**4. PRs** to feat/portfolio: feature/m5-c first, then feature/m5-b-rafters. Everything else in the final run passed (artifacts/m5-c/report.md, artifacts/m5-b1/report.md on feature/m5-b-rafters).
**5. Press Conference and Shoot Around** (spec m5-b2-press-and-shoot-around.md; integration branch feature/m5-b2-rooms in ../Portfolio-wt-m5b2-lead). Second pass is 5be21ba on feature/m5-b2-scene; a third is half done and uncommitted in ../Portfolio-wt-m5b2-scene: one ball on every tier, name plate clear of the panel on desktop, dots instead of connecting lines, the court's ball colour, the black rectangle on the press back wall, sign names of 12 px or more. Then the phone link, for Darian to judge both.
Darian's interests and contact links are in the data. Still wanted, no hurry: a sentence or two per interest.

## Before that (2026-12-27)
**M5-C round court.** Spec docs/specs/m5-c-round-court.md, approved with Darian's additions at its end: circle, 45 degree tunnels with labels, swipe or drag to turn, dropdown on phones, DARIAN WONG on the jumbotron, mini map. Branch feature/m5-c (main checkout); worktrees ../Portfolio-wt-m5c-{content,scene,camera,ui}, branches feature/m5-c-*.
Steps 1 and 2 done: all four lanes and main.ts are merged on feature/m5-c (1340 tests). The real intro, all five stops, wrapping, a tap mid-turn and the way back were run headless at both sizes on WebGPU and forceWebGL=1 (tests/e2e/m5c-flow.mjs). Phone preview on 4180 refreshed. Darian's notes (2026-12-27) are at the end of the spec. Round 2 is merged: corner tunnels, oval bowl, jumbotron at 7.0, phones at up to 2.5 pixel ratio with a step-down, sliced compile, `?fps=1` readout (1348 tests). **Layout approved by Darian 2026-12-27** (tunnels, jumbotron, no lag on their phone at 2.5 pixel ratio; exact fps not given). Now dressing. Blender models (feature/m5-c-models, scripts in src/scene/blender/) are being built: hoop, ball, jumbotron, jersey, scorer's and announcers' tables, benches; then portal and seats.
All nine Blender models are in, look round 2 merged and good: packed stands, ring text, LED board, ribbons (1378 tests). Per tier at the busiest stop: 43 / 52 / 64 draw calls, 52.7k / 89.5k / 103k triangles, all within limits. **Blocker being fixed (scene-dev):** on the low tier (every phone) preparing the Walk of Fame draws on the visible canvas, 1.3 to 2.0 s after landing on the court; tests/e2e/m5c-flash.mjs catches it. Also: the tunnels end in a black square (the far glow is gone), stray black bits beside the Film and Press tunnels, and a 532 ms start-up task at 4x CPU. Darian saw the pictures (2026-12-27): "really awesome", with five notes at the end of the spec (back hoop, one colour per tunnel, courtside audience, lighting review). Found 2026-12-27: taps on the rafters jerseys do nothing since the models went in (scene-dev has it). The lighting review is done: docs/specs/m5-c-lighting.md, queued for scene-dev after the floor audience. Merged since: flicker fixed on every tier and backend, floor audience, lighting items 1 to 3, 5, 6, 8 to 10, court built in slices (longest task while aiming 102 ms at 4x CPU, was 532), 1403 tests. Then fixed and checked with close-ups: back hoop, label edges, announcers' LED board, tunnel depth, beam pools and jumbotron streak (1405 tests, scene chunk 264.44 of 265 KB). Known: glare on the back hoop's glass on high (scene-dev has it), thin black strips at the crowd's edge by Film (probably the terrace's end faces), mini map overlaps the back hoop's board on desktop. **Preview on 4180 is this version; Darian was sent the link 2026-12-27.** Darian (2026-12-27): "Awesome! Natural now", with one more change: tunnels become a cut in the stands instead of a frame, and no one's view is blocked (last section of the spec). Done in two rounds and merged into feature/m5-c (1420 tests): concrete cut with sloped rails, an aisle on each side, nobody half hidden from the five stops, floor audience refilled; low draws 57 calls and 72.6k triangles at worst. Then check, review, PR.
Left alone: a headless "Google Chrome for Testing" (pid 75658, since 2026-12-26 13:43) from an earlier session; asked Darian whether to close it.
Known: scene chunk 263.4 KB gzip in the debug build, 260.5 in the normal one, limit 262; hoop seek label `dark` captures a lit frame the first time (debug tool only). court-nav.spec.ts and wire2-round2.spec.ts still test swipe-to-travel. Then: dressing, review, PR. Blender 5.3.1 is installed (/Applications/Blender.app); scripts run headless with `--background --python`, no add-on or MCP server needed; GLB export works.
Batch B needs Darian's list of five to seven interests.

**Left over from M5-A:** Darian will finalise the logos (Surge is redrawn from a screenshot; Vancity's and the club's are faint on the jersey; the logo's height is one number, `jersey.logo.centreY` in src/scene/rooms/workLook.ts). Asked and not answered, so left as they are: a shorter walk-in on repeat visits (FR-12 plays it in full), Walk of Fame frames small on desktop. Polish later: stiff layup hand and empty surroundings, pale WorkSafeBC orange and Vancity red (AgX). No AI clip: Darian prefers the live layup. Nobody has judged the sound by ear yet.
Watch: focusLoss.test.ts case 2 and preheat.test.ts each failed once under load. The top bar overflows at 320 px (M6).

**How we work until M6 (Darian 2026-12-26: "push faster and do more testing later, finalize features first"):**
- Per task: lint, typecheck, unit tests, build, only the browser checks for what changed, one look at captures, one review. No perf loops.
- Darian's eye test on the phone is the gate. No full e2e until M6, before launch at the latest.
- Check WebGPU and WebGL (`forceWebGL=1`), in headless Chromium with `channel: 'chromium'`, and read the console: the M4 pre-warm failed only on WebGPU.
- Few PRs: lanes branch from one integration branch, the lead merges them, one PR per room or batch.
- Rough version first (plain shapes, real camera and timing), Darian's notes, then the dressing. This worked very well in M4.

**Decided by Darian, applies to M5:**
- Court to room, every room (Darian 2026-12-26): the camera always turns and moves into that room's tunnel as one smooth move, also when the tunnel is out of frame at `end` (Film room behind the camera; side tunnels on phones). M4 builds the pattern on the Walk of Fame, M5 applies it to the others.
- Every room gets its own colours and theme (ADR-004). Red and gold belong to the Walk of Fame. The court keeps its look for now.
- What Darian liked in M4: dramatic build-up, a real walk through the room rather than a zoom, short black, flags left and right, icons in the frames with names below, "keep it simple" on phones. Clickable things must look clickable, and what the site shows must be clear.
- For M5 (Darian 2026-12-25, after trying #21): the Press room and Shoot-around buttons open an info panel right away (`PANEL_ROOMS` in src/ui/panel.ts) instead of showing the place. M5 press room and shoot-around must show the place first.
- Content waits for Darian ("let's not worry about the text for now, I need time to complete what I want to show"). Don't ask about text or categories until they bring it up, at the latest in M7. Munch and moodscapist have no category, so no frame leads to them.
- Until M6, ask Darian to judge looks only for the rooms being built.
- References from Darian (2026-12-25, NBA 2K; likes the vibe, direction not decided; also likes how dramatic the current look is). Local only in the main checkout's artifacts/style-refs/ (not ours to commit): locker room (warm wood lockers, name plates, hung numbered jerseys, neon lettering), night plaza (lit signs per destination, big screens, floor plaques in a ring), press conference (table with mics, repeating logo backdrop, answer choices as a menu). Take the mood, not the logos, players or brand marks.

**Where things are:** walk-in pattern src/paths/_template.ts (how to add a room is at the top), numbers in src/paths/tuning.ts, Walk of Fame look in src/scene/walkLook.ts, room CSS in src/ui/rooms/, sound in src/audio/walkSounds.ts, wiring in src/main.ts (`hasWalk`, `startWalk`, `startBack`). Reports: artifacts/m4-walk-of-fame/, artifacts/m3-l-court-look/, artifacts/perf/. Style mockups (not in git): ../Portfolio-wt-m3-gate/artifacts/style-mockups/.

**Small fixes, first M5 lane that touches the file:**
- scene-dev: `await` the court build (hall.ts, `void build('court')`) so a failure falls back to simple mode; a slow font can be waited for twice on an early tap; an interrupted pre-warm can run again during `turn`; before anything calls `setQuality`, a switch on a visible court must not go blank; `forceWebGL` is read from the live URL; "Seconds" comment in lighting.ts.
- ui-dev: a second `interrupted` event cancels the sound cleanup; two comments say the names are written on the frame faces; desktop /work layout shift 0.081 of 0.1.
- camera-dev: stale numbers in src/paths comments (frontdoor.ts, poses.ts).

**Standing craft rules for new rooms** (Darian approved 2026-12-24): camera damping always on, no linear easing on anything with weight, one key light per room with the rest falling to shadow, no flat ambient-only light, no entrances that scale up from 0. Adding these to CLAUDE.md is still to do. The treatment template needs a shot sheet per beat: movement, light, camera, sound.

**M6 debt:** Motion off and on across a window shape change keeps the old Locker room view until a resize (main.ts, `mode:changed`); the "no ring after a tap" rule should also clear box-shadow and cover .room-label (hall.css:884); split the 3D chunk and add a CI size limit for it; full e2e; court-nav.spec.ts:66-75 expects the old desktop buttons; no browser tests in the repo for the walk-in, skip, back, vault and labels; unit tests for the walk-in wiring in main.ts and for the court lines; warmup.test.ts needs an afterEach reset; one-frame hitches (PR #23; build the bloom pipeline before the first warmDraw slice); frame rates, desktop Lighthouse, a real phone; main 3D chunk 249.55 KB gzip by Vite after M5-A (247.60 after M4); five-friends test; court look ideas: corridor texture, dimmer press corridor, crowd rim light, rounder hoop pole, no side tunnels in view on phones.
- Open: does the 200 KB JS budget cover a /court deep link (276 KB at M3)? It is written for the shot, so treated as not covered.
- Darian's iPhone needed Sound off and on again on an older build; a fix is in #24, not confirmed by Darian yet.

**Phone preview:** port 4180 serves the main checkout's dist/. Build elsewhere with HALL_OUT_DIR=dist-preview (vite build, then `npx tsx scripts/prerender.ts`), then `rsync -a --delete --exclude mockups` into dist/. https://<Mac LAN IP>:4180/
**Never merge or push feature/m3-l-tests** (240 MB of raw captures).
**Worktrees:** all M2 to M4 ones (../Portfolio-wt-*, .claude/worktrees/*) are merged and can be removed when Darian agrees. Keep the mockups first, and check the one uncommitted file each in wt-m2-b and wt-m2-u.

## Decisions
- Features first, polish in M6 (Darian 2026-12-25). Until then fix only what blocks people; looks-rough items go on the M6 list below.
- Hosting waits until M7 (Darian 2026-12-25). Cloudflare recommended; Darian plans his own domain.
- M3-L lighting additions approved, merged in #20 (Darian 2026-12-25). No more reference images coming.

### Court goes round (Darian 2026-12-27, "in the future")
- The arena should be a round bowl like a real stadium, with the tunnels at its edge, so the ways to the Walk of Fame and the Locker room stop looking awkward. Its own spec after M5 batch A; touches arena.ts, WALK_ROUTES, the reveal, court poses, the crowd and court-nav, so it needs Darian's yes on when.
- Order agreed (Darian 2026-12-27): finish batch A, then the round court with swiping, then batch B. **No AI clip:** Darian prefers the live layup to what Gemini made, so the live one stays and may get polish later (hand, surroundings). Concept put to Darian: oval bowl, stand at centre court, swipe between the tunnels, tap to walk in; Darian said yes 2026-12-27 and suggested the tunnels at 45 degrees. Lead's layout: visitor at centre court facing a hoop, four tunnels on the diagonals; Walk of Fame front left, Locker room front right, Film room back right, Press room back left. Spec: docs/specs/m5-c-round-court.md, approved by Darian 2026-12-27 with additions at its end: room menu as a dropdown at the top on phones, DARIAN WONG on the jumbotron, a round mini map at the top right with an arrow for where you look. Build starts once PR #25 is merged; branch feature/m5-c (cut from feature/m5-a, holds only docs so far). Darian (2026-12-27): hoop is the first view on phones; a 3D label above every tunnel; the first view should also show jumbotron, rafters jerseys and crowd; Blender approved for the round court's main objects, in its dressing step (not installed yet: Darian needs Blender 5.1+ and the add-on, walk them through it then).
- Asked Darian: shorter walk-ins on repeat visits? FR-12 now plays the full one every time (Darian 2026-12-20).
- On a phone, a swipe should look around the court (Darian 2026-12-27, "ideally"). Today a swipe travels straight to a room, so the two clash. Lead's proposal: swipe looks around and settles on each tunnel, a tap on the tunnel or its button enters; reuse the Locker room's turn. Spec it with the round court.

### Batch B treatments, Darian's ideas (2026-12-27; write docs/walkins/<room>/treatment.md from these after the round court)
- **Rafters (education):** a flashback. Darian's latest jersey, SFU, is pulled up to the rafters to applause. Three jerseys (Darian 2026-12-27): **CHMS 16**, high school, orange and green; **MD 18**, college, black and silver; **SFU 26**, SFU's colours (maroon), in the middle. CHMS is Chung Hwa Middle School, MD is Maktab Duli; 16, 18 and 26 are the years Darian graduated. **Langara, Capilano and the rookie jersey are removed** (Darian): drop both exhibits and their content files, and fix the PRD. Treatment approved: docs/walkins/rafters/treatment.md. Spec drafted: docs/specs/m5-b1-the-retirement.md, **approved 2026-12-27**, answers at its end. Being built on feature/m5-b-rafters, stacked on feature/m5-c (its PR waits for the court's): contracts, content, camera, ui and main.ts wiring are merged there (1429 tests, worktree ../Portfolio-wt-m5b-lead). The rough scene side is merged too: jerseys painted and lit, lift, spotlight, standing light. Those first faults are fixed (1468 tests; 8.5 s in real time at both sizes; taps and links right). **Preview on 4180 is feature/m5-b-rafters** (court with the new tunnels plus the dressed Retirement, 1486 tests), sent to Darian 2026-12-28. Limits on that branch: 3D chunk 268 KB, models chunk 27 KB (debug build 267.1 and 26.1). Touch-up with scene-dev: ropes glow blue. Darian on the rough (2026-12-27): jerseys "all look awesome"; SFU touches the ground, so no fold: it hangs whole, hem 0.7 m up (end of the spec). Dressing done (whole jersey from 3.8 m, ropes, swing). **Darian approved the court, the tunnels, The Retirement and its sound (2026-12-28).** Ropes fixed (1486 tests). Final check and review running on both; two PRs: feature/m5-c -> feat/portfolio, then feature/m5-b-rafters on top of it. 3D chunk limit 266 KB on that branch.
- **Room names (Darian 2026-12-27: rename all, every word capitalised, creative ideas welcome):** Walk of Fame, Locker Room, Film Study, The Retirement, Shoot Around, Press Conference. Darian's own list said "Hall of Fame" for projects and "Film Research"; the lead kept Walk of Fame, because Hall of Fame is the whole site's name and stands on the jumbotron, and chose Film Study, what players call watching tape. Told Darian; one line each in ROOM_NAMES if they prefer their own. URLs and ids don't change.
- **Order (Darian 2026-12-27):** round court fixes, then Rafters, then Press room.
- **Shoot-around (personal interests):** dribble, step-back three in slow motion. Every half second an interest pops up along the arc of the shot; when the ball drops, it all stops and the interests stay on screen. Darian is open to better ideas. Lead's take: each interest hangs where the ball passed, so the arc itself becomes the menu; the swish locks them in and they become tappable. Needs Darian's list of interests; five to seven fit.
- **Press room (contact):** walk in from the side of the stage, up onto it, face the reporters and their camera flashes, sit down at the mic. It ends on answer choices as in NBA 2K press conferences (see the style reference in Resume here). Lead's take: the choices are the contact links. Flashes must stay soft, at most three a second, and off with reduced motion. This replaces the PRD's "no action beat".

### M6 list: UI/UX revamp session (Darian 2026-12-25; start M6 with it, research and mockups before code)
- Fonts and text sizes (still system fonts); phone layout, spacing and button placement as one pass.
- Buttons around the court look unpleasant and aren't intuitive enough: rethink the whole set (court nav, Back, Motion, Sound, Skip, jumbotron).
- Objects carry no lettering, e.g. the rafters jerseys. Decided 2026-12-27: lettering in 3D is allowed.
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
- M3 Front door and reveal: the shot, intro, sound, court navigation, court look (PR #13-#23). Darian signed off 2026-12-26.
- M4 Walk of Fame: walk-in "The Induction", Royal hall, vault, sound, desktop button row, walk-in pattern (PR #24).
  Timing and look approved by Darian on their phone; merged 2026-12-26.

## Notes for the next session
- Docs still say `main` and `<milestone>/<task>` branches; the decisions above override that.
- playwright-cli's SKILL.md suggests `npm install -g @playwright/cli`; use the local devDependency
  (`npx playwright cli`) instead, no global installs.
- impeccable (hooks unregistered, keep off) and emil-design-eng are extra skills, not in the plan.
- Run commands in worktrees via subshells `(cd W && ...)`; a bare `cd` moves the session (and agents) there.
- Browser checks headless only. Verify agents' test counts yourself (M1-3 reported 8/0, was 8/52).
- E2E uses port 4317 and dist-e2e/ via HALL_OUT_DIR; preview has a clean-URL middleware (merged with M1-3). appType mpa: M2 router must not rely on SPA fallback in dev.
