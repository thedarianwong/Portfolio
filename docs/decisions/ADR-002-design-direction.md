# ADR-002: Design direction, "Lights on for one"

**Date:** 2026-12-19   **Status:** accepted (2026-12-19)

Darian accepted the direction as proposed and kept all three open choices, which are now decided:
the locker room is violet `#4B2E83`, exhibit titles use the jersey-twill outline, and status chips
follow the three groups (now, done or delivered, not built yet).

## Context
PRD "Look and feel" fixes the colours (black base, blue `#1E63C7`, Hall-of-Fame gold, orange pop, no
green, one palette per room) and nothing else. PROGRESS.md lists the design direction as unset before
M2, when scene-dev builds the sets and ui-dev builds panels, the jumbotron and simple mode. Darian
loves the storyboard and has handed over the look. The brief is "immersive", with one committed
direction. Also fixed: exhibit text is HTML, chips use the honest status list, simple mode passes
Lighthouse a11y 100 (WCAG 2.2 AA), no cost, no third-party runtime, 200 KB gz of JS before the shot,
1.5 MB per room, and 30 fps on a phone. Visual reference: `ADR-002-style-tile.html` in this folder.

## Options
| Option | Measured | Pros | Cons |
| --- | --- | --- | --- |
| A. Lights on for one: an empty arena after hours, lit only where the work is | Every text pair below passes AA (computed, then re-checked by the lead with a script). Font weight not measured, target 90 KB woff2 or less | Darkness is cheap and immersive: fog to black hides room edges, so fewer triangles and textures. One idea links the reveal, the rooms and the HTML | Depends on lighting craft. Weak light pools would make the rooms feel empty, not intimate |
| B. Broadcast package: NBA-on-TV score bugs, lower thirds, wipes, metallic gold | None | Reads as basketball straight away | It's the category default. The chrome competes with the work, and the hype tone clashes with "honest beats impressive". Wipes add JS and motion |

B is rejected: a TV package shouts over live play and would make a learner's vault read like a
highlight reel. A keeps the basketball in the building, not in the facts.

## Decision
The hall is an arena after hours, lit for one visitor. Each room is a pool of its own coloured light
on one shared black, and exhibit titles are set like sewn jersey lettering.

**Concept, one line:** the house lights are off and the work hangs in the light like a retired number.
Boldness goes in one place, the jersey-twill titles (below). Everything else stays quiet.

### Typography (self-hosted woff2, Latin subset, variable)
- **Display: Big Shoulders Display** (SIL OFL 1.1). A condensed face drawn from Chicago civic
  signage, so it reads as tunnel signs and jersey block letters. Weights: 600 for signs and nav,
  800 for titles. Fallback: `"Avenir Next Condensed", "Arial Narrow", "Roboto Condensed", sans-serif`.
- **Text: Atkinson Hyperlegible Next** (SIL OFL 1.1, Braille Institute). Built for legibility,
  which suits an a11y-100 simple mode and is distinct from the display face. Weights: 400 body,
  700 emphasis and controls. Fallback: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`.
- Both licences must be confirmed when the files are downloaded, and `OFL.txt` ships next to the fonts.
- Loading: the front door uses only the system stack, so the shot never waits on a font. Fonts load
  while the visitor aims, with `font-display: swap` and size-adjusted fallbacks to keep CLS at 0.1
  or less.
- Scale in px (Bringhurst's classic scale): 14 / 16 / 18 (body) / 21 / 24 / 36 / 48 / 72. Display
  uses `clamp(48px, 7vw, 72px)`. Body line-height 1.6, display 1.0, measure 68ch at most. Labels are
  sentence case. All caps appears only on 3D tunnel signs, which are scene art, not exhibit text.
- **Jersey twill** (the signature, decided): titles 36px and up are a solid `--text-1` fill with an
  outline of 0.08em in the room's `field` colour, painted behind the fill (`paint-order: stroke
  fill`). This mirrors two-layer tackle-twill numbers. The colour changes per room, so the type
  carries the room palette. It is progressive enhancement: without it the fill still passes contrast.

### Colour tokens (base, shared by every room)
| Token | Hex | Use |
| --- | --- | --- |
| `--black` | `#000000` | Page base, fog colour in every room. True black, not tinted |
| `--ink-1` | `#0B1220` | Panel surface (solid behind text) |
| `--ink-2` | `#142033` | Raised controls, "done" chips |
| `--line` | `#2A3A55` | Decorative borders only (1.8:1 on black, never the only cue) |
| `--text-1` | `#F2F4F8` | Primary text |
| `--text-2` | `#A9B4C6` | Secondary text, dashed chip border |
| `--text-3` | `#7D8AA0` | Meta text (use on black or ink-1 only) |
| `--blue` | `#1E63C7` | Brand fill, court field. Text on it: `--text-1` or white |
| `--blue-bright` | `#5B93E6` | Links and blue text on dark |
| `--gold` | `#C9A14A` | Enshrinement staging: frames, rafters, Walk of Fame accent |
| `--gold-light` | `#E3C06A` | Rafters accent text, gold highlights |
| `--orange` | `#F06A1C` | The pop: the ball, focus ring, "You are here", now-chips. Text on it is black only |

### Room palettes (on `--black`; `field` = the room's colour, `accent` = text-safe)
| Room (RoomId) | field | accent | 3D key light | 3D rim | Mood |
| --- | --- | --- | --- | --- | --- |
| Court (`court`, `personal`) | `#1E63C7` | `#5B93E6` | `#EAF0FF` cool LED | `#1E63C7` | House lights coming on, glossy maple `#C68A4E` |
| Rafters (`education`) | `#F3E7C9` felt | `#E3C06A` | `#FFD58A` gold spot | none | One spotlight per jersey, felt banners |
| Walk of Fame (`projects`) | `#8E1B2C` carpet | `#C9A14A` | `#FFC27A` 2700K | `#8E1B2C` bounce | Warm uplights, gold-leaf frames |
| Locker room (`work`, decided) | `#4B2E83` steel | `#A78BFA` | `#FFB870` tungsten | `#4B2E83` | Pooled downlight over each locker |
| Film room (`research`) | `#E0569B` telestrator | `#E0569B` | `#DCE6FF` projector | `#E0569B` emissive | Near dark, projector cone, marker lines |
| Press room (`press`) | `#C9D1DC` silver | `#C9D1DC` | `#F4F6FA` softbox | none | The calm, high-key room, soft shadows |

No room uses hues from 70 to 190 degrees (green through teal).

### Contrast (WCAG 2.x, computed; the lead re-checked every pair with a script)
| Pair | Ratio | Allowed |
| --- | --- | --- |
| text-1 on black / ink-1 | 19.1 / 17.0 | All text |
| text-2 on black / ink-1 / ink-2 | 10.0 / 8.9 / 7.8 | All text |
| text-3 on black / ink-1 / ink-2 | 6.0 / 5.4 / 4.7 | All text (ink-2 is close to the floor, avoid) |
| blue-bright on black / ink-1 | 6.8 / 6.0 | All text |
| blue on black | 3.7 | Large text 24px+ and UI borders only |
| text-1 on blue / white on blue | 5.2 / 5.7 | All text |
| gold on black / ink-1; black on gold | 8.7 / 7.7; 8.7 | All text |
| gold-light on black / ink-1 | 12.0 / 10.7 | All text |
| orange on black / ink-1; black on orange | 6.8 / 6.0; 6.8 | All text. White on orange is 3.1, banned |
| violet / magenta / silver accents on black | 7.7 / 6.0 / 13.6 (on ink-1: 6.9 / 5.3 / 12.2) | All text |
| text-1 on crimson field / violet field | 8.1 / 9.5 | All text |
| line on black | 1.8 | Decorative only |

### Spacing, radii, borders
- Spacing on a 4px base: 4, 8, 12, 16, 24, 32, 48, 64, 96. More space goes above a heading than
  below it.
- Radii follow hierarchy: chips and buttons 2px, panels 6px, jumbotron 0 (a hard-edged LED panel).
  No pill shapes.
- Borders: 1px `--line` on panels. Each panel has a 3px top stripe in the room `field`, like the
  stripe sewn on a banner. No drop shadows. Depth comes from light, so the panel sits on solid ink-1.
- Touch targets are 44x44px at least. Focus: a 2px `--orange` outline offset by 2px, on every control.

### Motion (HTML UI; shares eases with GSAP)
- Principle: lights, not slides. UI elements are switched on in place rather than flying in.
- Eases: `--ease-settle: cubic-bezier(.16,1,.3,1)` (GSAP `expo.out`), `--ease-exit:
  cubic-bezier(.55,.085,.68,.53)` (`power2.in`), camera `power2.inOut`, impact `expo.out`.
- Durations: press 120ms, hover and highlight 200ms, panel open 320ms (opacity 200ms plus the top
  stripe drawing left to right with scaleX over 320ms), panel close 160ms, room accent crossfade
  480ms.
- Walk-ins stay under 9s (Darian 2026-12-26). HTML waits for the walk-in's `end` label, then lights. A skip jumps to
  `end` with UI already on and no transition. The jumbotron flicker (three steps, 240ms) plays once,
  in the reveal only. Simple mode has no transforms, and opacity changes take 120ms at most.

### Components
- **Exhibit panel:** a right sheet on desktop, `min(560px, 44vw)` wide, and a bottom sheet in
  portrait up to 85vh. Both scroll inside and sit on solid ink-1 with the room stripe on top. Order:
  year (display 600, accent) with the status chip, then the twill title, then role and org on their
  own lines in text-2 (no middle-dot strings), then the one line (21px), links as 2px-radius outline
  buttons, the story (18px, 68ch), and see-also. "Close" is text plus an icon, top right.
- **Jumbotron nav:** the same skeleton on every screen size. Collapsed, it is a top-centre button
  showing the current place. Expanded, it is a black LED panel (CSS dot grid, 4px pitch, 6% white).
  Each destination is a lit sign: room name (display 600, 28px), its plain meaning in text-2 (for
  example "Projects"), and a 4px bar in the room `field` on the left. The current place shows
  "You are here" in orange. The 3D jumbotron mirrors this list as scene art.
- **Status chips (decided):** text always shows the status. Colour never signals prestige, and gold
  stays out of chips. Three groups: *now* (Live, Current) is orange fill with black text. *Done or
  delivered* (Shipped, Study, Past, Graduated, Transferred) is ink-2 fill, text-1, with a 1px text-3
  border. *Not built yet* (Concept, Brainstorm, Scoped, Planning) is transparent with a 1px dashed
  text-2 border, like a line chalked but not painted. An exhibit with no status shows no chip.
- **Skip link (front door):** visible from the first frame, bottom-right, reading "Skip to the
  court". System font 16px/700, text-1 on black, 1px text-2 border, 2px radius, underline on hover,
  orange focus ring. Simple mode also has a standard "Skip to content" link, hidden until focused.
  *Amended 2026-12-24 (Darian's phone test):* the link sits top-left, clear of the throwing area, and visibly reads "Skip ›". Its accessible name is still "Skip to the court".
- **Persistent controls:** "Back to court" top left; motion and sound toggles top right; ink-2 buttons.

### 3D art direction (scene-dev)
- **Stylised, not realistic:** simple sculpted forms lit like a museum diorama. Flat or smooth
  low-poly shapes, vertex colour, baked AO, at most one 1024px KTX2 atlas per room, plus one 1024px light map for the court (M5-C). Floor planks and
  the LED dot grid are procedural TSL, not textures.
- **Darkness is the material:** fog is always `#000000`, with density set per room, so every room
  dissolves into the same black and reads as one building. One key spot, one room-colour rim and
  emissive signs. Ambient stays very low.
- **Immersion within budget:** eye height 1.6m; light pools that lead the eye to clickables; fake
  volumetric beams as additive cone meshes; first-person hands lit by the room; foreground parallax
  in walk-ins.
- **Tiers** (starting targets, to be measured in the M1 spike): *low/phone* DPR 1.5 or less, baked
  shadows, no bloom, 100k triangles and 60 draw calls or fewer, no dust. *high* DPR 2 or less, one
  2048 shadow-casting spot, bloom with a high threshold (emissives only), up to 2k instanced dust
  motes. AgX tone mapping. No grain, chromatic aberration or lens dirt.
- Materials: banners in felt (roughness 0.95), frames in gold leaf (metalness 1, roughness 0.3),
  maple (roughness 0.35), lockers in painted steel (0.6). No real logos or names until Darian
  supplies them.

### Simple mode (still the hall)
It keeps the same black, type, room tokens and components, with no canvas. Each route is one page
with: a tunnel-sign header (room name in twill), the room stripe, a soft pool of the room `field`
fading down from the top (radial gradient at 12%, behind no text), and the jumbotron as a static
top nav with the same LED grid. Exhibits are plaques in a single 68ch column with chips. It looks
like the same building with the lights on, not a different website.

## Consequences
- ui-dev puts the CSS tokens in one file under `src/ui/`. The room hexes have one shared source:
  the `RoomPalette` type is in the M1-2 contracts (`src/types/palette.ts`, type only), and the
  values are in `src/data/palettes.ts`, owned by content-dev (M1-3). Scene and UI import both
  read-only.
- Two font files enter `public/`. test-runner checks their weight (target 90 KB or less), CLS, and
  that no font request comes before the shot is playable.
- Revisit if the light pools read as empty on a real phone or twill titles hurt legibility in testing.
