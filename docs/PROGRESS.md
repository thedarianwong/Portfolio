# Progress

The lead updates this after every step. A new session reads it first and resumes from "Resume here".
Keep it short: current state, not history. Finished milestones collapse to one line.

## Now
- M4 Walk of Fame is merged (#24, 2026-12-26). Next milestone: **M5, the other rooms**.

## Resume here (2026-12-26)
Branch feature/m5-kickoff (main checkout), cut from feat/portfolio at 7d907b3; it holds only this file's update. Carry it into the first M5 PR.

**Ask Darian first, one at a time:**
1. DECIDED (Darian 2026-12-26): the other walk-ins run under 9 s, with build-up. Replaces the PRD's 4 s; amend the PRD with the M5 specs.
2. DECIDED (Darian 2026-12-26): Locker room "Got Traded", first person, 7.5 to 8.5 s: 0-3.5 turn and move into the tunnel, crowd fades; 3.5-5 phone buzzes and lights up in the dark (traded); 5-6.5 door, short hold, swings open, warm light spills; 6.5-8.5 walk in, stop at Darian's locker, nameplate slides in with a click. Warm wood lockers, violet accent (ADR-002). Layout: work on the left, two leadership lockers on the right. Details left to the lead. Batch A = locker room and film room, batch B = press room, rafters, shoot-around.

3. DECIDED (Darian 2026-12-26, go-ahead for the spec update and the rough versions of both rooms, Film walk-in as in its treatment): no captain's C; icons, not words, on the phone (swap arrows); no 3D lettering in either room. Locker room is circular, like a real NBA locker room: work on the left of the curve, leadership on the right. Each locker: company logo, jersey in the company colour, plate with company and title (HTML). Phone: swipe turns the head and settles on one locker at a time, starting in the middle, plus arrow buttons; desktop shows all.
   Logos: Archive/my-portfolio/public/logos/ (bci, TransLink, WSBC, Vancity; Archive/ is gitignored), ../MSSC-website/client/public/logo.png, and SFU Surge from Darian's screenshot (~/.claude/uploads/ea863dfe-b3c7-4387-afc0-bc03ef806603/68e79dc8-image.png). Surge is purple, like its banner: white bolt in a circle.
   Jobs confirmed (Darian 2026-12-26), add to exhibits.ts: TransLink, Software Test Analyst, Jan to Sep 2024; WorkSafeBC, Analytics Solutions Engineer, Jan to Dec 2025; Vancity, Data and People Analytics, May to Aug 2026. All Past. BCI stays Current; its title is still open (now "Data Engineering Intern", old site "Data and Analytics Engineer"), so leave it as it is until Darian says.

**State:** branch feature/m5-a. Darian tried the rough version (2026-12-27): Locker room "awesome", layout and swipe stay. Notes are in the spec's "Amendments after the rough version": Locker room goes to dressing; its phone reads YOU HAVE BEEN TRADED; the Film walk-in becomes a layup, rough again first. Lanes: m5-a-content (fields), m5-a-scene (Locker dressing), m5-a-film (tape), m5-a-camera (both timings), then m5-a-ui (text on plates, room CSS, sound). BCI title is "Data and Analytics Engineer" (Darian). Second note 2026-12-27: lettering in 3D is fine everywhere, names belong on the objects (CLAUDE.md changed); after the current lanes, m5-a-frames puts icon and name inside the Walk of Fame frames. Darian will send the Surge logo later. After that: three small lead fixes, e2e counts 27 to 30, review, PR.
Status: check done (artifacts/m5-a/report.md), review passed in round 2 (1090 tests), PR feature/m5-a -> feat/portfolio open: **Darian merges**. Lane status 2026-12-27: every lane is merged into feature/m5-a (1065 tests): dressed Locker room (2 look rounds), the layup, painted names on plates, tapes and Walk of Fame frames, themes, sound, 8.7 s timing. Beats captured on WebGPU and WebGL 2, phone flow run, preview on 4180 refreshed. Darian (2026-12-27) likes all three rooms; one change: logo on the jerseys, plates with company, title and month-year dates. Dates merged; m5-a-scene is doing jersey and plates. Then: captures, review, PR. Frames on desktop and repeat-visit length were asked twice and not answered: both stay as they are.
Lead fixes done: early `data-mode` (layout shift 0 on five pages at both sizes, was up to 0.137), early skip stays black, a stale room failure no longer drops to simple mode, favicon, e2e counts 30.
Known: work chunk 10.67 KB gz against 10 KB (up to 11 accepted, say so in the PR); WorkSafeBC orange and Vancity red a little pale (AgX tone mapping); layup hand stiff, surroundings empty (polish later); logo sits a bit lower on the jersey (Darian), m5-a-scene; Darian will finalise the logos later; sound never heard by us.
Also: focusLoss.test.ts case 2 failed once in a camera-lane run, then passed every time (watch). The top bar overflows at 320 px (M6 phone layout).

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
- **Rafters (education):** a flashback. Darian's latest jersey, SFU, is pulled up to the rafters to applause.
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
