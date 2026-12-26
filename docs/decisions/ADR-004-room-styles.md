# ADR-004: Each room has its own style, starting with Royal for the Walk of Fame (amends ADR-002)

**Date:** 2026-12-26   **Status:** proposed. The style choices are Darian's (2026-12-26); the font is a recommendation.

## Context
ADR-002 gave every room one shared look: the same type, panels and buttons, with only two colours changing. Before M4, Darian compared three mockups of the Walk of Fame and the court, at phone and desktop size (`artifacts/style-mockups/`, not in git).

## Options
| Option | Measured | Pros | Cons |
| --- | --- | --- | --- |
| A. Royal: deep red and gold, columns, arches, banners | Interface text 4.8:1 or higher. No frame-rate test | Grand, suits an induction walk | Dark; its title font is slow to read |
| B. Game night: slanted blue slabs | Same | Clearest button layout | Closest to other sports games |
| C. Stitched: green felt and jersey mesh | Same | Closest to jerseys | Green is ruled out by the PRD; the red tunnel would have to change |

## Decision
**The Walk of Fame is Royal, brighter and more welcoming than the mockup. Every room gets its own colours and theme.**

- **The court keeps its current look.** Red and gold stay out of it. Its existing red tunnel, which marks the way to this room, is part of that look and stays.
- **Desktop court buttons take B's layout:** one row along the bottom. Colours, lettering and the phone layout don't change.
- **What a room may change:** 3D set and lighting, panel, buttons, headings, lettering.
- **What every room shares:** black behind everything, layout and control positions, status chips, focus ring, 44 px targets, simple mode, and exhibit text as HTML.
- **How it's built:** one stylesheet per room, `src/ui/rooms/<room>.css`, applied only in that room. The two palette colours still come from `src/data/palettes.ts`.

### Font for this room (recommended, Darian to confirm)
| Choice | For | Against |
| --- | --- | --- |
| **Texturina for titles, buttons and text** | In the mockup Darian liked; easier to read; one file | Titles are less ornate than in the picture |
| Grenze Gotisch titles, Texturina for the rest | Matches the picture exactly | Two files; capitals like H, F and U are slow to read; can look medieval |
| System fonts | Nothing to load | Loses the royal feel |

- **Licence:** both are SIL Open Font License 1.1, free to self-host, with no reserved font name. The licence file ships next to the font.
- **Size:** not measured yet. The limit is 40 KB for a Latin-only variable woff2, inside ADR-002's 90 KB total. If it's over, use two fixed weights.
- **Loading:** self-hosted in `public/fonts/`, with no request to Google. It loads only on Walk of Fame pages, so the front door never waits for it. A size-matched fallback prevents layout shift.

## Consequences
- **Replaces parts of ADR-002 in this room only:** its fonts, outlined titles, square corners and flat panels. It also relaxes "darkness is the material": this room starts dark and ends bright.
- **ADR-002's 4 s walk-in limit** is up to 9 s here (PRD, amended 2026-12-26).
- **More to maintain:** each room adds a stylesheet, contrast checks and possibly a font. Each room's font must be 40 KB or less and load only there.
- **Revisit if** the rooms stop feeling like one building, or the font fails on a real phone.

## Still open
- The font above.
- Styles for the other rooms, chosen one by one in M5.
- The court's lettering, its phone button layout, and the "Hall of Fame" and "Darian Wong" lettering shown in the mockups.
- Short lettering on 3D props such as jerseys (M6 list). Until decided, there is none.
