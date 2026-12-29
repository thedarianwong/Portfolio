# MyCareer portfolio: PRD

> Names, approved by Darian 2026-12-28: the site is "MyCareer" (was Hall of Fame); the projects room is "Hall of Fame" (was
> Walk of Fame). Older specs, decisions and file names keep the old words.

Dec 19, 2026 · @Darian Wong

## Summary

Darian’s portfolio is a basketball career, told as an arena (site name: MyCareer). The site opens on a hoop; swipe up to shoot, alone in a dark gym, and a make lights up the arena as the stands fill (ADR-003). From center court, three tunnels lead to the Hall of Fame (projects), the locker room (work and leadership) and the film room (research). Education hangs in the rafters overhead, personal interests are played on the court floor, and a small press room holds contact details and the resume. Every room is entered through a short first-person 3D moment, and a motion toggle turns all of it into a fast, plain site with the same content.

### Goals

1. A home for all of Darian’s work that a one-page resume and a GitHub profile can’t hold.
2. An experience people remember and replay: the shot, the reveal, the walk-ins.
3. Honest from top to bottom: every status label says exactly where a piece of work stands.
4. Cheap to grow: adding an exhibit means adding one data entry and one markdown file.
5. $0 to run: static hosting, free tools, no subscriptions.

### Non-goals

- Recruiter funnels, analytics dashboards or lead capture. A resume link is incidental.
- A CMS or a backend. Content lives in the repo.
- Multiplayer, accounts or comments.
- Generated video as the site itself. Video may appear later as a trailer, not as the hall.

## Audience and principles

The hall is for Darian first: his identity, his vault, a place to show his work properly. Visitors (friends, collaborators, the occasional recruiter) are welcome guests, never the design target. He is learning and building, not a finished professional, and the site never says otherwise.

1. **Honest beats impressive.** Status chips use one fixed, plain list. Basketball flavour lives in the staging (lockers, jerseys, tapes), never in the facts.
2. **The shot is always makeable.** Generous make window, gentle assist after two misses, skip link always visible.
3. **Motion earns its seconds.** Every walk-in is short, skippable at any moment, and ends on a still frame.
4. **One hall, not six websites.** One arena, one black base, a palette per room, one camera that travels.
5. **Simple mode is first-class.** Same content and URLs with no canvas; also the fallback when 3D fails.
6. **Fast on a mid-range phone.** Quality tiers picked at load, assets loaded per room.
7. **Cheap to build, easy to grow.** When two ideas are equally good, pick the one with fewer new places to build.

### Look and feel

- Black base, sharp blue `#1E63C7`, Hall-of-Fame gold accents, basketball orange as the pop. No green, which is Munch’s colour; the one exception is the CHMS jersey (Darian 2026-12-27).
- Each room has its own palette on the shared black base, so it reads as one building.
- Mobile and desktop share the same navigation skeleton.
- The arc (ADR-003): alone in the dark for the shot, a lit and full arena for the career rooms, alone again for personal interests. The crowd is stylized (silhouettes and phone lights), never a claim about an audience.

## Experience map

The court is the hub of a round arena (Darian 2026-12-27): four tunnels under the seats, at 45 degrees from where the visitor stands, and two experiences on the court itself.

```
[Front door] --make or skip--> [THE COURT (hub)], facing the hoop

  Hall of Fame  \      hoop      /  Locker room
  projects       \   jumbotron  /   work | leadership
                  \   rafters  /    
                    [ visitor ]      swipe, drag or arrows turn; tap a tunnel to walk in
                  /            \     rafters: education; ball: shoot-around, personal
  Press room     /              \   Film room
  contact       /                \  research, a tape per study
```

Education and personal interests never leave the court: look up for the rafters, shoot from marked spots for interests. Every room returns to the court.

## Storyboard

The visit is one continuous camera: shoot, wake the arena, then walk. Every timing below is a target for the greybox, not a promise; each walk-in stays under 9 seconds (Darian 2026-12-26) and can be skipped at any frame.

### Point of view and the shape of every room

- **Walk-ins are Darian’s eyes.** The visitor lives Darian’s moments in first person: the phone that says “traded” is his phone; on the film-room tape, his hand lays the ball up. Darian never appears as a character; at most his hands and feet.
- **Rooms are the visitor’s eyes.** When a walk-in ends, the camera settles into a calm standing view where the visitor looks around and clicks.
- **Every room has the same shape:** a few seconds of action, then the camera pulls back or settles onto the end frame, a live 3D scene where everything can be clicked. It is real-time 3D on a camera timeline, never a video file, so any touch skips straight to the end frame.
- **Energy varies by room.** The film room and locker room open with action; the press room is a calm walk.

### 1. Front door: the game-winner

1. Straight-on view: ball at the bottom, hoop up top, like a classic mobile basketball game. A small “Skip” link sits in a corner.
2. Drag up to aim; a dotted arc shows the path. Release to shoot.
3. Make: rim bounce or clean swish, net snaps, first sound plays (the swipe counts as the browser’s required gesture). Miss: the ball comes back. After two misses the make window quietly widens.
4. On the make, the camera follows the ball through the net and drops to the top of the key.

The front door is a lightweight 2D canvas with no 3D library, so it is playable almost instantly. Three.js and the court load in the background while the visitor aims; the make crossfades through the net into the 3D court. If the 3D isn’t ready yet, the net holds on a short swish beat until it is.

### 2. The reveal (about 3 s)

1. The arena is dark. Lights come on section by section, then the stands fill.
2. The jumbotron flickers on; the rafters catch a spotlight.
3. Tunnel signs light up one at a time: Hall of Fame, Locker Room, Film Room, Press Room.
4. End frame: standing behind center court in a full, lit arena, facing the hoop, with the jumbotron and the rafters above it. Turning shows the four tunnels.

### 3. The court (hub)

- **Jumbotron (navigation).** Carries Darian’s name in lights. Its menu lists every destination; tap one to go. Also the always-available way out of any room.
- **The Retirement (Education, Darian 2026-12-27).** Three jerseys hang in the rafters: CHMS 16, SFU 26 in the middle, MD 18. Tap one, or use the menu, and the flashback plays: the lights fall, CHMS 16 and MD 18 light up, and SFU 26 is pulled up between them to applause. Each jersey then opens its own page.
- **Shoot Around (Personal Interests, Darian 2026-12-27).** Tap the ball at the top of the key, or use the menu: the house and the crowd fade out and you are alone again. Two dribbles, a step back, and a three in slow motion; every half second an interest lights up along the arc. When the ball drops, the arc stays in the air and each interest on it opens its page. Simple mode lists the interests. The earlier idea, a shooting game with a spot per interest, is parked.

### 4. Hall of Fame (Projects)

1. Walk-in: camera dollies down a red carpet; project banners pass on both sides.
2. End frame: three large framed certificates at the end of the hall: **Real Consumers**, **Data**, **Software**.
3. Tap a frame: it opens that category’s gallery of year plaques (year, title, status chip, one line). Tap a plaque: the full exhibit.

### 5. Locker room (Work and Leadership)

1. Walk-in, “Got Traded”: in the dark hallway a phone buzzes and reads “YOU HAVE BEEN TRADED”, the locker-room door opens, a new nameplate slides into place.
2. End frame (Darian 2026-12-26): a round room, **Work** on the left of the curve, **Leadership** on the right. Each locker has the company logo, a jersey in the company colour, and a plate with company and title. A phone turns to one locker at a time.
3. Tap a locker: it opens to the jersey with role, organization, years and one line. The shelf (highlights) stays empty for now.

### 6. Film room (Research)

1. Walk-in (Darian 2026-12-27): a first-person layup. Drive, lay it up, the ball drops through the hoop (under 9 s in all).
2. The camera pulls back fast: it was tape on the film-room screen all along. Projector glow, X’s and O’s on the whiteboard.
3. End frame: a shelf of tapes, one per study. Tap a tape: it plays a short title card, then opens the exhibit.

### 7. Press room (Contact)

1. Walk-in (Darian 2026-12-27): up the side of the stage, camera flashes from the reporters, sit down at the mic. Flashes stay soft and rare (at most three a second), and there are none with reduced motion.
2. End frame: from the seat, over the mic. A reporter asks how to reach you, and the answers are the contact links: email, LinkedIn, GitHub, resume. Only links Darian has supplied are shown.

### Leaving any room

A “Back to court” control is always visible. Returning reverses the last camera beat in under a second, never the whole walk-in.

## Content model

All content lives in `src/data/exhibits.ts` (typed entries) plus one `content/<id>.md` story per exhibit. Both the 3D hall and simple mode read only from these files.

### Exhibit fields

| Field | Type | Example | Notes |
| --- | --- | --- | --- |
| `id` | string | `factor-research` | Unique; also the URL slug |
| `room` | enum | `research` | projects, work, research, education, personal, press |
| `category` | enum | `data` | Projects only: real-consumers, data, software |
| `wall` | enum | `captain` | Locker room only: work, captain |
| `captain` | boolean | `true` | Captain’s wall only: Darian led the group; not shown |
| `logo` | string | `bci.png` | Locker room only: file in `public/assets/work/`; optional |
| `jersey` | string | `#4B2E83` | Locker Room and The Retirement: jersey colour; optional |
| `trim` | string | `#FFFFFF` | Locker Room and The Retirement: second colour; on a rafters jersey also the letters and number; optional |
| `lettering` | string | `SFU` | The Retirement only: across the chest |
| `number` | string | `26` | The Retirement only: under the lettering; the highest hangs in the middle |
| `year` | string | `2024–25` | Year or range |
| `title` | string | Factor Research |  |
| `status` | enum | Live | From the status list below |
| `role` | string | President | Work, leadership and education |
| `org` | string | SFU Surge | Work, leadership and education |
| `oneLine` | string | Four-factor S&P 500 model, honest backtest | One sentence |
| `links` | object | `{ repo, demo, writeup }` | All optional |
| `seeAlso` | string\[\] | `['unified-quant-system']` | Cross-links, such as a study and the thing built from it |
| `highlights` | string\[\] | `[]` | Locker shelf; empty for now, filled later with no code change |

### Status list

| Status | Means | Used in |
| --- | --- | --- |
| Concept | An idea written down | Projects |
| Brainstorm | Being explored, nothing built | Projects |
| Scoped | Scope written, not started | Projects |
| Planning | Design under way, no working build | Projects |
| Study | A research write-up with findings | Research |
| Shipped | Built and in someone’s hands, including testing | Projects |
| Live | Running and maintained in public | Projects, research |
| Current | Role held now | Work, leadership |
| Past | Role finished | Work, leadership |
| Graduated | Studies completed | Education |
| Transferred | Studied there, moved on | Education |

### Where today’s content goes (proposed; confirm when final content arrives)

| Room | Spot | Exhibit | Status |
| --- | --- | --- | --- |
| Hall of Fame | Data frame | Unified Quant System (2026) | Live |
| Hall of Fame | Data frame | News Digest (2026) | Scoped |
| Hall of Fame | Software frame | Cafe Shift Scheduler (2025) | Shipped |
| Hall of Fame | Software frame | Software Factory (2026) | Brainstorm |
| Hall of Fame | To be placed (not Real Consumers until people use it) | Munch (2026) | Planning |
| Hall of Fame | To be placed (not Real Consumers until people use it) | moodscapist (2026) | Concept |
| Film room | Tape | Factor Research (2026); see also Unified Quant System | Live |
| Film room | Tape | Sentiment vs Prediction Markets (2026) | Study |
| Film room | Tape | The Agent Company Question (2026); see also Software Factory | Study |
| Film room | Tape | Confidence-Scored Nutrition (2026); see also Munch | Study |
| Locker room | Work | BCI, Data and Analytics Engineer (2026) | Current |
| Locker room | Work | Vancity, Data and People Analytics (May to Aug 2026) | Past |
| Locker room | Work | WorkSafeBC, Analytics Solutions Engineer (Jan to Dec 2025) | Past |
| Locker room | Work | TransLink, Software Test Analyst (Jan to Sep 2024) | Past |
| Locker room | Leadership | SFU Malaysia-Singaporean Club, President (2024–25) | Past |
| Locker room | Leadership | SFU Surge, HR Coordinator (2023, two years) | Past |
| The Retirement | Jersey SFU 26 | Simon Fraser University, BSc Math and Computing Science (June 2026) | Graduated |
| The Retirement | Jersey MD 18 | Maktab Duli (2018) | Graduated |
| The Retirement | Jersey CHMS 16 | Chung Hwa Middle School (2016) | Graduated |
| Court | Shoot-around spots | Personal interests (to be supplied) |  |
| Press room | Podium | Contact links, resume, socials (to be supplied) |  |

The study lives in the film room and the thing built lives in the Hall of Fame; `seeAlso` links them both ways.

**Real Consumers** means products that real people use today. Planned and concept products stay out of that frame until they have users; Darian places them with the final content.

## Functional requirements

Each requirement is written so a test or a reviewer can say yes or no.

### Front door

- **FR-1** Touch, mouse and keyboard can all shoot. Keyboard: hold Space to set power, release to shoot.
- **FR-2** A dotted arc previews the shot while aiming.
- **FR-3** The outcome (swish, rim-in, miss) is decided at release from swipe speed and angle, then animated on a ballistic arc. No physics engine.
- **FR-4** After two misses the make window widens. After five, a hint appears.
- **FR-5** A skip link is visible from the first frame and leads to the court.

### Navigation and routes

- **FR-6** Every place has its own URL: `/` front door, `/court`, `/projects`, `/projects/real-consumers` (and data, software), `/work`, `/research`, `/education`, `/personal`, `/press`, and `/<room>/<id>` for any exhibit.
- **FR-7** Opening a deep link lands in that room or exhibit directly, with no shot and no walk-in.
- **FR-8** Browser back and forward move between places like normal pages.
- **FR-9** The jumbotron and a “Back to court” control are reachable from every room.

### Walk-ins

- **FR-10** Each room has one walk-in, built as a GSAP timeline with named beats.
- **FR-11** Any input during a walk-in skips to its end frame.
- **FR-12** A walk-in plays on every entry in motion mode (Darian 2026-12-20); any input skips it to `end`. Deep links still skip it.

### Exhibits

- **FR-13** Exhibit panels are real HTML over the canvas: selectable text, readable by screen readers. In motion mode they open as one centre pop-up, the same in every room, in the room's colours (docs/specs/m5-d-popup-and-names.md, Darian 2026-12-28).
- **FR-14** A panel shows title, one line, a facts list (year or dates, status chip, kind, role, built with, result; empty ones left out), the markdown story, links and see-also links.
- **FR-15** Status chips only use the status list.

### Simple mode and motion

- **FR-16** A motion toggle is visible on every screen. It hides with the top bar while a pop-up is open (M5-D) and is back when it closes. Off means no canvas, no camera moves, no shot.
- **FR-17** `prefers-reduced-motion` starts the site in simple mode; the toggle can override it.
- **FR-18** The build writes static HTML for every route. With JavaScript off, those pages still show all content.
- **FR-19** If WebGL and WebGPU are both unavailable, the site falls back to simple mode with a one-line note.

### Sound

- **FR-20** No sound before the first gesture. After the swipe, sound plays at low volume.
- **FR-21** A mute control is always visible and remembered for the visit.

### Quality and debug

- **FR-22** Quality tier (high, medium, low) is chosen at load from device signals; `?quality=` overrides it.
- **FR-23** `#debug` opens a panel to scrub walk-ins by beat label and tune camera values.
- **FR-24** Room assets load when the room is first approached, not at startup.

### Hooks for later

- **FR-25** An event bus emits events such as `shot:made`, `room:entered` and `exhibit:opened`, so achievements can be added later without touching room code.

### Point of view and shoot-around

- **FR-26** Walk-ins are first person from Darian’s eyes; no full-body avatar. Rooms use a standing visitor camera.
- **FR-27** Shoot-around reuses the front-door shot module; a make shows the spot’s interest on the jumbotron.
- **FR-28** After two misses at a spot the interest shows anyway; a “Just show me” control reveals it with no shot.

## Non-functional requirements

The hall must feel premium on a mid-range phone and cost nothing to run.

| Area | Requirement |
| --- | --- |
| JavaScript before the front door is playable | 200 KB gzipped or less (the front door is 2D canvas; Three.js loads in the background) |
| Assets per room | 1.5 MB or less, loaded on approach, cached after |
| Frame rate | 60 fps on desktop; a steady 30 fps or better on a mid-range phone |
| Largest Contentful Paint | 2.5 s or less on the front door and every static page |
| Layout shift | CLS 0.1 or less |
| Accessibility | Lighthouse accessibility 100 in simple mode; WCAG 2.2 AA contrast; every control reachable by keyboard; visible focus |
| Browsers | Latest two versions of Chrome, Safari (macOS and iOS), Firefox and Edge |
| Renderer fallback | WebGPU where available, WebGL 2 otherwise, simple mode if neither |
| Hosting | Cloudflare Pages free tier; no server code |
| Cost | $0; any paid tool needs Darian’s explicit yes |
| Maintainability | New exhibit = one data entry + one markdown file; no other file changes |
| Privacy | No trackers, no cookies, no third-party scripts at runtime |

## Tech stack and architecture

Vanilla TypeScript and Three.js, no UI framework: one shared arena with authored camera paths doesn’t need a component tree, and it keeps the scene far lighter.

### Stack

| Layer | Choice | Notes |
| --- | --- | --- |
| Build | Vite + TypeScript (strict) | Static output only |
| 3D | Three.js, pinned to the current release at scaffold | WebGPURenderer with TSL shaders, auto-fallback to WebGL 2; confirmed by a one-day spike (bundle size, phone frame rate) before committing |
| Animation | GSAP (free, all plugins) | Walk-ins as timelines with labels; `gsap.matchMedia()` for reduced motion |
| Debug | lil-gui | Only loaded behind `#debug` |
| Audio | Web Audio API with a thin wrapper | Synthesized UI sounds plus a few CC0 samples (swish, rim, crowd) |
| Content | Typed TS data + markdown, rendered at build | Same source for hall and simple mode |
| Static pages | Prerender script at build | One HTML page per route |
| Assets | Primitives first; Blender for hero pieces; gltf-transform (meshopt, KTX2) | CC0 libraries for HDRIs and textures |
| Tests | Vitest (logic), Playwright (screens, motion captures) | Lighthouse audits in CI |
| Hosting | Cloudflare Pages, free tier | Preview deploy per branch |
| Later, only if needed | Lenis (scroll dolly), Rapier (free-play shooting), Astro islands (if exhibit pages grow) | Not installed at start |

### Folders and owners

```
src/
  main.ts
  state/    machine.ts  router.ts  events.ts        owner: UI
  ui/       panel.ts  jumbotron.ts  simple.ts  toggles.ts   owner: UI
  input/    swipe.ts  keyboard.ts                   owner: UI
  audio/    audio.ts  sounds.ts                     owner: UI
  scene/    arena.ts  quality.ts  rooms/*.ts        owner: Scene
  shot/     outcome.ts  arc.ts  frontdoor.ts                      owner: Scene
  paths/    frontdoor.ts  reveal.ts  <room>.ts      owner: Camera
  data/     schema.ts  exhibits.ts                  owner: Content
content/    <id>.md                                 owner: Content
public/assets/<room>/*.glb
scripts/    prerender.ts
tests/
```

Each developer agent edits only its owner’s folders.

### State machine

| State | Enters on | Leaves on |
| --- | --- | --- |
| `frontDoor` | Visit to `/` with motion on | `SHOT_MADE` or `SKIP` → `reveal` |
| `reveal` | Make or skip | Timeline ends or `SKIP` → `court` |
| `court` | Reveal ends, back from a room, or `/court` | `PICK(room)` → `walkIn(room)`; `PICK(jersey)` → `walkIn(education)`; `PICK(spot)` opens an exhibit in place |
| `walkIn(room)` | First visit to a room | Timeline ends or any input → `room(room)` |
| `room(room)` | Walk-in ends, repeat visit, or deep link | `OPEN(id)` → `exhibit(id)`; `BACK` → `court` |
| `exhibit(id)` | Tap or deep link | `CLOSE` → its room |

Simple mode uses the same machine with `frontDoor`, `reveal` and `walkIn` skipped. The router maps every non-transient state to a URL and back.

### Rendering

- The front door is a separate 2D canvas module with no Three.js. After it: one renderer, one camera, one scene graph. Room sets attach when approached and stay cached.
- The camera director plays walk-in timelines; each timeline’s final label is the room’s end frame, used by skip, repeat visits and deep links.
- HTML layer sits above the canvas for panels, jumbotron fallback, toggles and skip links.
- Quality tiers change pixel ratio, shadow resolution, post-processing and texture size.

### Testing

- Unit tests for the state machine, router and shot outcome.
- A debug seek hook (`window.__hall.seek(label)`) lets Playwright screenshot every beat on desktop and portrait phone sizes, as contact sheets for review.
- Performance traces with Chrome DevTools MCP before each milestone gate.

The lead defines the `window.__hall` debug hook (seek a beat label, read state) in `src/main.ts`, present only in development and preview builds.

## Claude Code setup

Skills install into the project’s `.claude/skills/` in three waves, each when its milestone starts. Full research and links: [skills research and backbone plan](https://claude.ai/artifact/Ju6L9BwBBtcHxNgyEE8h95).

| Wave | Install | Purpose |
| --- | --- | --- |
| 1, scaffold | `cloudai-x/threejs-skills` (fundamentals, geometry, materials, lighting, animation, interaction, loaders, asset-pipeline, performance) | Current Three.js APIs and the gltf-transform pipeline |
| 1 | `dgreenheck/webgpu-claude-skill` | WebGPU renderer and TSL, if the spike confirms WebGPU |
| 1 | `greensock/gsap-skills` (core, timeline, plugins, performance) | Timelines, labels, reduced motion |
| 1 | `anthropics/skills`: frontend-design | Design direction for the HTML layer |
| 1 | `microsoft/playwright-cli` | Screenshots and motion captures |
| 2, front door and walk-ins | `gamedev-skills/awesome-gamedev-agent-skills`: game-feel, camera-systems, input-systems | Shake, hit-stop, camera and gesture patterns |
| 2 | `majidmanzarpour/threejs-game-skills`: threejs-debug-profiler, threejs-qa-release | Canvas and mobile debugging, canvas QA |
| 2 | `hall-director` (ours, written with skill-creator) | The director workflow below |
| 2, optional | `KumarSashank/motiscope` | Timing measured from reference clips |
| 3, polish | `addyosmani/web-quality-skills` | Performance, Core Web Vitals, accessibility audits |
| 3 | `vercel-labs/agent-skills`: web-design-guidelines | HTML layer review |
| 3 | `dannyjpwilliams/ui-sound-design-skill` | Web Audio sounds from descriptions |
| 3 | `hall-content` (ours) | Adding exhibits, status rules, honesty rules |

MCP servers: Chrome DevTools MCP for performance traces; the official Blender MCP (Blender 5.1+) for hero assets.

Do not install: other all-in-one Three.js skills, React Three Fiber skills, threejs-game-director, paid generator skills, Rapier.

### Skill safety

- Install by exact `owner/repo`; read `SKILL.md` and every script first.
- No hooks unless read and wanted (Impeccable, if used, installs with hooks off).
- Pin to a commit; review diffs before updating. No skill gets API keys.

### Team workflow

1. Spec or design agent drafts the change.
2. Darian approves the spec.
3. Developer agents work in separate worktrees, each editing only its owner’s folders; at most 2–3 in parallel.
4. Test agent captures screenshots, contact sheets and audits; it never edits `src/`.
5. An independent reviewer (never the author) reviews the PR.
6. Only Darian merges.

Every walk-in PR ships with its end frame and its simple-mode equivalent.

### Starter CLAUDE.md

The current `CLAUDE.md` lives in the starter kit and in the repo root; the build plan describes it. It holds the stack, the rules that never bend, folder ownership, the task loop and how work is checked.

## Director workflow for the walk-ins

Darian directs; Claude is the crew. Accuracy comes from a stack of small controls, chiefly a fixed start frame and end frame per shot, numbers instead of adjectives, and approval gates before anything gets pretty.

### What Darian provides per walk-in (30–45 minutes)

1. **One-page treatment:** the moment in one sentence, mood and sound references, end frame, simple-mode end frame, done-when.
2. **4–6 storyboard panels:** sketches or reference screenshots (NBA broadcast, 2K angles), each paired with numbers: lens, camera height, duration.
3. **Top-down blocking sketch:** court, camera path and ball path, in metres.

### What Claude builds

1. **Greybox animatic:** primitive shapes at real scale, start and end camera keys, lens in mm. Expect 2–4 rounds; each director note changes one parameter.
2. **Dress the set:** materials, lighting, polish, at most about 3 look rounds.
3. **Simple-mode end frame** in the same PR.

### Shared vocabulary

| Note | Maps to |
| --- | --- |
| Wider / tighter | Lens mm (vertical field of view) |
| Crane up / down | Camera height (`position.y`) |
| Handheld | Smooth noise on position and rotation |
| Impact shake | Trauma value, squared, decaying |
| Hold | Seconds between beat labels |
| Snap / ease | GSAP ease on that beat |

The GSAP timeline is the edit: every beat has a label, labels double as seek points for screenshots and as the words in notes. Reference clips are free; their timing can be measured with motiscope.

### Worked example: the chase-down (film room)

An early example of the format, since replaced by a layup. The final beats and times are in `docs/walkins/film-room/treatment.md`.

| Beat | Time | Camera | Note |
| --- | --- | --- | --- |
| sprint | 0.0–1.6 s | Eye height 2.1 m, 24 mm feel, handheld | Closing on the ball carrier |
| pin | 1.6–2.2 s | Rises to 3.5 m | Impact shake on contact with the glass |
| deflect | 2.2–2.8 s | Hold | Ball pinned, crowd sound peaks |
| reveal | 2.8–3.6 s | Fast pull-back | It was tape on the film-room screen; land on the end frame |

Template first: the Hall of Fame walk-in is built and approved before the other rooms copy its pattern.

## Milestones

Seven milestones, each closed by a gate Darian approves. Placeholder content from this PRD fills the hall until the final project and experience list arrives.

1. **M1 Scaffold.** Repo, `CLAUDE.md`, wave 1 skills, schema and placeholder exhibits, prerender script, Cloudflare Pages preview, renderer spike. Gate: the preview opens on Darian’s phone; spike result recorded.
2. **M2 Playable skeleton.** Arena and rooms in primitives, court hub, jumbotron, all routes and deep links, exhibit panels, simple mode, motion toggle. Gate: real-phone test passes; Lighthouse accessibility 100 in simple mode; every FR in Navigation, Exhibits and Simple mode passes.
3. **M3 Front door and reveal.** Wave 2 skills; the shot (FR-1 to FR-5), the reveal, first sounds and mute. Gate: most testers make the shot within three tries; the front door is playable within the JavaScript budget.
4. **M4 Template walk-in.** Write `hall-director`; take the Hall of Fame walk-in and the three frames through treatment, greybox and dress. Gate: Darian approves the template.
5. **M5 Other rooms.** Locker room (trade walk-in, two walls), film room (chase-down reveal), press room, rafters retirement, and shoot-around (reusing the M3 shot code). At most 2–3 in parallel. Gate: each passes greybox review, then look review.
6. **M6 Polish.** Wave 3 skills, performance traces, Blender hero assets (the round court's come earlier, in M5-C), sound pass, accessibility audit. Gate: every budget met on a mid-range phone.
7. **M7 Content and launch.** Darian’s full list becomes exhibits and stories; final status check against the honesty rules. Gate: Darian reads every exhibit and merges.

## Later, out of scope, and open questions

### Later (designed for, not built)

- **Coach’s office:** leadership moves from the captain’s wall into its own room off the locker room, once there are enough roles to fill it.
- **Achievements and secrets:** swish with no rim, bank shot, half-court make, every room visited. The event bus (FR-25) is the hook.
- **Locker shelves:** highlights per role, filled through the `highlights` field.
- **Trading cards or draft mechanics** inside a room.
- **Launch trailer** made with HyperFrames or a screen recording, in a separate folder.
- **Free-play shooting** with Rapier physics.

### Out of scope

Backend, CMS, accounts, comments, analytics, multiplayer, generated video as the site, paid services.

### Open questions

1. **Project placement:** where Munch, moodscapist and the Cafe Shift Scheduler sit, given that Real Consumers means used by real people today. Darian supplies details with the final content.
2. **Personal interests:** which interests go on the floor spots.
3. **Jumbotron order:** proposed Hall of Fame, Locker Room, Film Room, Rafters, Shoot-around, Press Room.
4. **Renderer:** confirm WebGPU with TSL after the M1 spike.
5. **Press room links:** which contacts, which socials, which resume file.
