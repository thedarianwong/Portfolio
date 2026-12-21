# M2-C: One page renderer for static pages and panels, markup contract, no-JS check

**Owner:** content-dev   **Branch:** feature/m2-c-content (cut from feat/portfolio, PR into feat/portfolio)   **Status:** approved
**Merge order:** first (C, then B, then A). Lanes A and B run in parallel with this one.

## Goal
Make one browser-safe renderer the only source of HTML for every route, used by the prerender at build
and by the app's panels at runtime, and expose it to the other lanes as `HallContent`.
PRD: Navigation and routes, Exhibits, Simple mode and motion, Content model, NFR Maintainability;
ADR-002 Components and Simple mode.

## Covers
- FRs: FR-6 (a page for every route), FR-14 (exhibit fields in ADR-002 order), FR-15 (chips only from
  the status list), FR-18 (all content with JS off). Supports FR-9 (Back to court and the jumbotron nav
  on every static page) and FR-13 (the panel shows this HTML).
- Budgets: JS before the shot. Only the eager part of `content.ts` (exhibit data, palettes, route list)
  may sit in the entry graph. `marked`, the renderers and the stories load in a lazy chunk. LCP and CLS
  of static pages.

## Files (content-dev folders only)
- `src/data/pages.ts`: the renderers moved out of `scripts/prerender.ts`: `renderPage(route, exhibits,
  stories): PageHtml | null`, `routes(exhibits)`, `pageTitle`, `escapeHtml`, `renderStory`. Browser-safe:
  no `node:` imports and no `import.meta.glob`.
- `src/data/stories.ts`: lazy loader `loadStory(id)` that uses `import.meta.glob('../../content/*.md',
  { query: '?raw', import: 'default' })`. The prerender never imports it.
- `src/data/content.ts`: `createContent(): HallContent`. `exhibits`, `palettes` and `routes()` are eager.
  `page()` uses `import()` to load `pages.ts` and `stories.ts`.
- `src/data/schema.ts`: add `ROOM_MEANINGS: Record<RoomId, string>`, taken from the PRD storyboard
  headings: Projects, Work and leadership, Research, Education, Personal interests, Contact. Change
  `ROOM_NAMES.personal` from 'Personal' to 'Shoot-around' (PRD open question 3); the id stays `personal`.
- `scripts/prerender.ts`: keeps only file I/O and calls `pages.ts`. `fillShell` fills `<title>`,
  `<header id="hall-bar">`, `<main id="simple">` and the `<body>` attributes. It throws if any of them
  is missing. The `<script` and `javascript:` story checks stay.
- Tests: `src/data/pages.test.ts`, `src/data/content.test.ts`, `scripts/prerender.test.ts` (extend).

## Markup contract (C emits it, B styles and enhances it, and neither lane changes it alone)
- `<body data-room="<PlaceId>" style="--room-field:<hex>;--room-accent:<hex>">`. The values come from
  `PALETTES`. `/` and `/court` use `court`.
- `#hall-bar`: `<a class="back-to-court" href="/court">Back to court</a>` (left out on `/` and `/court`).
  Then `<nav class="jumbotron" aria-label="Hall">` with one `<a href="/<room>" data-room="<room>">` per
  `ROOM_IDS`, in that order. Each link holds `<span class="sign">{ROOM_NAMES}</span><span
  class="meaning">{ROOM_MEANINGS}</span>`. The link for the exact page gets `aria-current="page"`.
  On category and exhibit pages, the link for their room gets `aria-current="location"`. Last comes an
  empty `<div class="hall-controls"></div>`, where B mounts the motion toggle.
- `<main id="simple" data-route="<route>" data-room="<PlaceId>">` holds exactly one `h1`. Room lists
  are `<ul class="plaques">` of `<li class="plaque">` items (title link, year, chip, one line, captain
  "C"). An empty room shows `<p class="empty">` with the PLACEHOLDER line.
- An exhibit is `<article class="exhibit">`, in the ADR-002 order: `<p class="year">` (year, then
  chip), `h1`, `<p class="role">` and `<p class="org">` (only when present), `<p class="one-line">`,
  `<ul class="links">`, `<section class="story">` (with `h2` "Story"), `<section class="see-also">`,
  then the back links.
- Chip: `<span class="chip" data-status="<Status>"><Status></span>`. An exhibit with no status gets no chip.

## Contract changes for the lead (land in one M2-0 PR before any lane starts)
```ts
// src/types/content.ts (new; add `export type * from './content'` to index.ts)
import type { Exhibit } from './exhibit';
import type { Palettes } from './palette';
import type { PlaceId } from './scene'; // PlaceId comes from the M2-A contract changes
export interface PageHtml {
  route: string;  // normalised, no trailing slash; '/' is the front door
  title: string;  // full <title> text, e.g. "Film room | Hall of Fame"
  room: PlaceId;
  bar: string;    // inner HTML of <header id="hall-bar">
  body: string;   // inner HTML of <main id="simple">
}
export interface HallContent {
  exhibits: readonly Exhibit[];
  palettes: Palettes;
  /** Every prerendered route. */
  routes(): readonly string[];
  /** The same HTML the prerender writes for that route; null if the route is unknown. Lazy. */
  page(route: string): Promise<PageHtml | null>;
}
```
**Shell (`index.html`, lead):** inside `<body>`, before the script: `<a class="skip-link"
href="#simple">Skip to content</a>`, `<header id="hall-bar"></header>`, `<div id="hall-stage"
hidden></div>`, `<main id="simple" tabindex="-1"><h1>Hall of Fame</h1></main>`.

## Must not touch
src/types/, src/main.ts, index.html, package.json, src/ui|state|input|audio/, src/scene/, src/shot/,
src/paths/, tests/. Exhibit values in `exhibits.ts` stay as they are: no new facts about Darian.

## Acceptance checks
1. [ ] `npm run typecheck` and `npm run test` pass. The report gives pass and fail counts.
2. [ ] FR-6: the build writes 27 route pages, and `createContent().routes()` equals that set exactly.
3. [ ] FR-18 (test-runner extends `tests/e2e/no-js.spec.ts`, headless, JS off): on every route there is
       one `h1`, the bar has Back to court (except on `/` and `/court`) and 6 jumbotron links in
       `ROOM_IDS` order, and exactly one link carries `aria-current`. All the M1-3 content checks still pass.
4. [ ] FR-14: on exhibit pages, the DOM order matches the markup contract. Role and org appear only
       when present. Every link starts with `https://` or `mailto:`.
5. [ ] FR-15: every `.chip` has a `data-status` equal to its text, and that status is in `STATUSES` and
       in `STATUS_BY_ROOM` for the page's room. The rookie jersey page has no chip.
6. [ ] Same source: for every route, `page(route).body` and `.bar` match the inner HTML of the
       prerendered `main` and `header` byte for byte.
7. [ ] Code split: neither dist/index.html's entry script nor its modulepreload files contain `marked`.
       `pages.ts` and the stories are in lazy chunks. The report gives the gz size of the eager content code.
8. [ ] Maintainability: a fixture exhibit plus a `.md` file in a temp dir gets a page and appears in
       `routes()`, with no other file changed.
9. [ ] `fillShell` throws when `#hall-bar` or `main#simple` is missing.
10. [ ] The diff of `exhibits.ts` is empty. The reviewer checks that the `ROOM_MEANINGS` strings come from PRD headings.
11. [ ] Visual: no beat labels (no timelines). Headless JS-off screenshots of `/`, `/court`,
        `/projects/data`, `/work`, `/research/factor-research` and `/press` at 1280x800 and 390x844.
        Pages are unstyled until the lead wires the lanes.

## Out of scope
- CSS and styling (B), the runtime router, panels, a 404 page, fonts, real content, the hall-content skill.

## After the merge
The lead's wiring passes `createContent()` to B's machine, router and UI, and passes `exhibits` and
`palettes` to A's `createScene`. The FR walk and Lighthouse run on the wiring branch (see m2-b-ui.md).

## Decisions (Darian 2026-12-20)
- Jumbotron order and labels (PRD open question 3): `ROOM_IDS` order, which is Walk of Fame, Locker
  room, Film room, Rafters, Shoot-around, Press room. The personal entry reads (b) "Shoot-around"; the
  id stays `personal` and its meaning stays "Personal interests".
