# M1-3: Content schema, placeholder exhibits, prerender

**Owner:** content-dev   **Branch:** feature/m1-3-content-schema (cut from feat/portfolio, PR into feat/portfolio)   **Status:** draft

## Goal
Add the runtime schema and validation, one placeholder exhibit for each named PRD row, markdown
stubs, and a prerender script that writes static HTML for every route.
PRD: Content model (Exhibit fields, Status list, Where today's content goes), FR-6, FR-14, FR-15, FR-18.

## Covers
- FRs: FR-6 (a static page per route), FR-15 (status list enforced), FR-18 (pages readable with
  JS off), the static subset of FR-14.
- NFR: Maintainability (new exhibit = one entry + one .md). Budgets: none. Pages carry no extra JS.

## Files (content-dev folders only)
- `src/data/schema.ts`: `STATUSES` (the 11 PRD statuses, in PRD order), `ROOM_IDS`, `CATEGORIES`,
  `WALLS`, `STATUS_BY_ROOM` (from the "Used in" column: projects get Concept, Brainstorm, Scoped,
  Planning, Shipped, Live; research gets Study, Live; work gets Current, Past; education gets
  Graduated, Transferred), a `PLACEHOLDER` marker constant, and `validateExhibits(list): string[]`.
  A compile-time check confirms `STATUSES` equals the M1-2 `Status` union.
- Validation rules: ids unique and kebab-case; no id equals a category slug; status, if present, is
  allowed for the room; `category` only on projects; `wall` and `captain` only on work; `captain`
  only when wall is `captain`; every `seeAlso` target exists and links back.
- `src/data/exhibits.ts`: 16 entries, one per PRD row that names an exhibit (6 Walk of Fame,
  4 Film room, 3 Locker room, 3 Rafters). Values come only from the PRD. Every missing string is
  `PLACEHOLDER`, `links: {}`, `highlights: []`. Specifics:
  - Munch and moodscapist get no category ("to be placed"). Nothing goes in real-consumers.
  - seeAlso pairs, both ways: Factor Research and Unified Quant System; The Agent Company Question
    and Software Factory; Confidence-Scored Nutrition and Munch.
  - Locker: BCI is wall `work`. Malaysia-Singaporean Club is wall `captain` with `captain: true`.
    SFU Surge is wall `captain` with `captain: false`. Role and org are split as written in the PRD.
  - Rookie jersey (2019, Brunei to Canada): room `education`, no status.
  - Personal and Press get no exhibits (PRD: "to be supplied").
- `src/data/palettes.ts`: `export const PALETTES = {...} satisfies Palettes`, with the values copied
  exactly from ADR-002's Room palettes table: `court` and `personal` share the court values,
  `rimLight: null` where the table says "none". The `fogDensity` values are starting guesses that
  scene-dev tunes later through a content-dev PR. Scene and UI import it read-only.
- `content/<id>.md` × 16: `# <title>` plus the placeholder line. No frontmatter.
- `scripts/prerender.ts`: runs after `vite build`. It uses `dist/index.html` as the shell, sets
  `<title>`, and fills `<main id="simple">`. It writes `dist/<route>/index.html` for `/court`,
  `/projects`, `/projects/{real-consumers,data,software}`, `/work`, `/research`, `/education`,
  `/personal`, `/press` and `/<room>/<id>`. `/` gets the court links injected. Room pages list
  exhibits (title, year, status chip text, one line, link). Exhibit pages show the FR-14 fields,
  the rendered markdown and see-also links. Empty rooms show the placeholder. All text is HTML-escaped.
- `src/data/schema.test.ts`, `scripts/prerender.test.ts`: unit tests.

## Needs the lead
- `package.json` on this branch: `build` becomes `vite build && <runner> scripts/prerender.ts`.
  The runner is tsx, or Node 22 native type stripping if it handles the imports (lead's choice).
  Also add one pinned markdown-to-HTML devDependency.
- No contract changes. Uses M1-2 `Exhibit`, `Status` and `Palettes` read-only.

## Acceptance checks
- [ ] typecheck and test pass. Each validation rule has a test with a failing fixture.
- [ ] `validateExhibits(exhibits)` returns `[]`.
- [ ] Exactly 16 exhibits. Each title, year, status, room, wall and captain matches its PRD row.
      The reviewer cross-checks every non-placeholder value against the PRD.
- [ ] The report lists every `PLACEHOLDER` by exhibit and field.
- [ ] Every exhibit has `content/<id>.md`, and no .md file lacks an exhibit.
- [ ] `npm run build` writes 27 route pages (11 place routes plus 16 exhibits).
- [ ] JS disabled (Playwright `javaScriptEnabled: false`): every route shows one h1 and its content.
      Exhibit pages show title, year, status chip if any, role and org if any, one line, story and see-also links.
- [ ] Every chip on every page is in the status list.
- [ ] `PALETTES` has a key for every `RoomId` plus `court`. Every colour matches `/^#[0-9A-F]{6}$/i`.
      Every value equals the ADR-002 table. No hue falls between 70 and 190 degrees (no green).
- [ ] A test adds a fixture exhibit and .md in a temp dir. Prerender writes its page with no other change.
- [ ] Visual: no beat labels. JS-off screenshots of /court, /projects and /research/factor-research,
      desktop and portrait.

## Out of scope
- Styling, the runtime router and simple-mode UI (ui-dev, M2), 3D, panels.
- Real content, links, personal and press entries, a 404 page, the hall-content skill.

## Dependencies
- M1-1 and M1-2 merged.

## Open questions for Darian
- SFU Surge: the PRD says "2023, two years". Should the year read "2023" or a range? Which range?
- Langara, then Capilano: one jersey or two, and which years?
- Cafe Shift Scheduler: use the PRD table's Software frame for now (PRD open question 1)?
- Factor Research: may the PRD example one-liner "Four-factor S&P 500 model, honest backtest" be used?
