# M2-B: State machine, router and deep links, panels, jumbotron, simple mode, motion toggle, bus

**Owner:** ui-dev   **Branch:** feature/m2-b-ui (cut from feat/portfolio, PR into feat/portfolio)   **Status:** approved
**Merge order:** second (C, then B, then A). Builds against src/types only; content comes in as `HallContent`.

## Goal
Build the event bus, the state machine, the router with deep links, the HTML jumbotron, the room and
exhibit panels, simple mode and the motion toggle, with no canvas or three.js dependency.
PRD: State machine; Navigation and routes; Exhibits; Simple mode and motion; "Leaving any room";
ADR-002 Components, Motion, Simple mode.

## Covers
- FRs: FR-6, FR-7, FR-8, FR-9, FR-12 (in the machine), FR-13, FR-14, FR-15, FR-16, FR-17, FR-19 (note
  and fallback), FR-25 (`room:entered`, `exhibit:opened`, `mode:changed`). A placeholder skip control for FR-5.
- Budgets: everything here is in the entry chunk. No `three`, `gsap` or `marked`, and nothing from
  src/scene|data|paths. Report the gz size of src/state plus src/ui. CLS <=0.1. Lighthouse a11y 100 in simple mode.

## Files (ui-dev folders only)
- `src/state/events.ts`: `createBus(): EventBus`. A listener that throws is logged and does not stop `emit`.
- `src/state/machine.ts`: a pure `transition(state, event, ctx)`, plus `createMachine({ content, mode,
  path, bus }): HallMachine`. It implements the PRD table, plus these rules:
  - Initial state: `/` in motion mode is `frontDoor`. `/` in simple mode is `court`. Any other known
    route goes straight to its state, never `walkIn` (FR-7).
  - From `court`, `PICK(room)` goes to `walkIn` on the first visit to that room in this page load, then
    to `room` (FR-12). From `court`, `PICK(jersey)` goes to `exhibit('education', id)`. `PICK(spot)` goes
    to `room('personal')` in M2. From `room('projects')`, `PICK(category)` goes to `room('projects', c)`.
    From a room, `PICK(exhibit)` or `OPEN` goes to `exhibit`.
  - `CLOSE` from `exhibit` returns to its room, with the exhibit's category for projects. `CLOSE` from
    `room('projects', c)` goes to `room('projects')`. `BACK` goes to `court`.
  - `SKIP` and `TIMELINE_END` leave `frontDoor`, `reveal` and `walkIn`. `SET_MODE('simple')` turns
    those three into `court`, `court` and `room`. Simple mode never enters them.
  - It emits `room:entered` and `exhibit:opened` once per entry.
- `src/state/router.ts`: `pathFor(state)` and `stateFor(path, mode, content)`. A route is known only if
  it is in `content.routes()`, and a trailing slash is normalised. `startRouter({ machine, content })`:
  - It catches same-origin clicks on `a[href]` that point to known routes (no modifier keys, no
    `target`) and calls `pushState`. A room link clicked from `court` becomes `PICK(room)`. Every other
    click becomes `NAVIGATE`. `popstate` becomes `NAVIGATE` and never plays a walk-in (FR-8).
  - `walkIn` pushes the room's URL. It sets `document.title` from `PageHtml.title`. After a client
    navigation, focus moves to the new `h1`; the first load leaves focus alone.
  - It never reloads the page and never relies on an SPA fallback. In `npm run dev`, entering at a
    sub-path is not supported; deep links are tested on the preview build (prerendered pages).
- `src/state/mode.ts`: `initialMode({ search, reducedMotion, stored })`. Order: `?mode=simple|motion`,
  then the stored choice, then `prefers-reduced-motion` (FR-17), then motion. The toggle stores its
  choice in sessionStorage `hall:mode`. Simple mode sets `data-mode="simple"` on `<html>`.
- `src/ui/tokens.css`, `src/ui/hall.css`: the ADR-002 tokens, imported from `src/ui/index.ts` so Vite
  links the CSS in the shell and no-JS pages are styled too. Room colour comes only from
  `--room-field` and `--room-accent`; the CSS has no room hex values. Chip groups use `[data-status]`
  selectors. Orange focus ring, 44px targets, the LED grid, panel sheet sizes. Simple mode uses no
  transforms and no opacity change longer than 120 ms.
- `src/ui/chips.ts`: `CHIP_GROUP: Record<Status, 'now' | 'done' | 'notYet'>`, as decided in ADR-002.
- `src/ui/jumbotron.ts`: enhances the prerendered `nav.jumbotron`. In motion mode it collapses to a
  top-centre button with the current place; expanded, it lists every destination with "You are here".
  Escape closes it and returns focus. In simple mode it is a static nav. It updates `aria-current` on navigation.
- `src/ui/panel.ts`: in motion mode, `main#simple` becomes the panel (a right sheet on desktop, a
  bottom sheet in portrait), so content never appears twice on the page. It shows `PageHtml.body`. It
  opens for exhibit, category, press and personal states. Other rooms get an "In this room" button that
  opens the room list, so every exhibit can be reached by keyboard without the canvas. Close (a button
  or Escape) sends `CLOSE`. Focus goes to the panel's `h1` and back to the trigger.
- `src/ui/simple.ts`: hides `#hall-stage`. It keeps the prerendered DOM when `main[data-route]` equals
  the path (no re-render, no CLS). Otherwise it renders `PageHtml.bar` and `PageHtml.body`. It sets
  `body[data-room]` and the room variables from `content.palettes`.
- `src/ui/toggles.ts`: a motion toggle in `.hall-controls` on every screen, with `aria-pressed`.
  Switching it sends `SET_MODE`, stores the choice and emits `mode:changed`.
- `src/ui/skip.ts`: on the motion-mode `frontDoor`, a "Skip to the court" button bottom right
  (ADR-002) that sends `SKIP`. Required: until M3, `/` in motion mode is this placeholder front door,
  showing only "Skip to the court". M3 replaces this placeholder.
- `src/ui/index.ts`: `mountUi({ bus, machine, content }): { mode(): Mode; fallbackToSimple(note:
  string): void }`. The FR-19 note goes in a `role="status"` region.
- `src/ui/harness.ts`, `tests/ui/fixtures.ts`: a dev-only harness with fixture `HallContent` and a grey stage.
- Tests in `tests/ui/`: `machine`, `router`, `mode`, `bus`, `chips`, plus DOM tests with happy-dom for
  the panel, the jumbotron and link interception.

## Contract changes for the lead (land in the M2-0 PR)
```ts
// state.ts
export type HallEvent = /* existing members */ | { type: 'SET_MODE'; mode: Mode };
export interface HallMachine {
  state(): HallState;
  send(event: HallEvent): void;
  /** Runs after every transition; returns an unsubscribe function. */
  subscribe(fn: (next: HallState, prev: HallState) => void): () => void;
}
```
Also used from M2-0: `HallContent` and `PageHtml` (m2-c-content.md), and the new `PickTarget` kinds
(m2-a-scene.md). The markup contract is in m2-c-content.md. Root: a dev-only `ui-harness.html`
(Vite serves it in dev; it is not a build input) and a pinned `happy-dom` devDependency.

## Must not touch
src/types/, src/main.ts, index.html, package.json, src/data/, content/, scripts/, src/scene/, src/shot/,
src/paths/, tests/e2e/. Never reference `window.__hall`. No cookies. Never draw exhibit text in a canvas.

## Acceptance checks (unit and DOM on this branch; the visual check uses the harness, headless)
1. [ ] typecheck and test pass. The report gives pass and fail counts.
2. [ ] FR-6, FR-7: `stateFor` and `pathFor` round-trip all 27 fixture routes. Unknown and wrong-room
       paths return null. The initial state for any route other than `/` is never `walkIn` or `frontDoor`.
3. [ ] FR-8: `popstate` reaches the right state and never a walk-in.
4. [ ] FR-12: a second `PICK` of the same room in one page load goes straight to `room`.
5. [ ] FR-9: Back to court and the jumbotron can be reached by keyboard in every state. Tab order: skip
       link, Back to court, jumbotron, motion toggle, content.
6. [ ] FR-13, FR-14: the panel shows `PageHtml.body` unchanged, and its text can be selected. Focus
       goes to its `h1` on open. Escape sends `CLOSE`.
7. [ ] FR-15: every chip comes from `CHIP_GROUP` over `Status`. No other file in src/ui hard-codes a
       status name, and every status has a selector in hall.css.
8. [ ] FR-16: the toggle is present in every state in both modes. Off hides the stage, emits
       `mode:changed`, and leaves `frontDoor`, `reveal` and `walkIn`.
9. [ ] FR-17: with reduced motion and no stored choice, the mode is simple. A stored choice overrides
       it, and `?mode=` overrides both.
10. [ ] FR-19: `fallbackToSimple(note)` shows the note and switches to simple mode.
11. [ ] FR-25: the bus supports on, emit and unsubscribe. The machine emits each event once, with the right payload.
12. [ ] Imports: src/state and src/ui import nothing outside src/types except their own files (grep).
13. [ ] Visual: no beat labels (no timelines in M2). Harness captures at 1280x800 and 390x844: the
        court with the jumbotron collapsed and expanded, a room with "In this room" open, a category
        gallery, an exhibit panel with chip and see-also, simple-mode room and exhibit pages, the FR-19 note.

## After the merges: the lead's wiring (branch feature/m2-wire)
- Lead wiring in `src/main.ts`: `createBus`, `createContent`, `initialMode`, `createMachine`,
  `mountUi`, `startRouter`. In motion mode, after first paint, `import('./scene')` and run
  `createScene`, then `init` on a canvas in `#hall-stage`; if `init` rejects, call `fallbackToSimple`.
  Forward `scene:picked` to `PICK`. On each state, call `attachRoom` and `setCameraPose(endFrame)`. With
  no timelines in M2, send `TIMELINE_END` straight away for `reveal` and `walkIn`. On `mode:changed`,
  pause or start the scene. Wire `__hall.state`, `mode`, `labels` (`['end']`) and `seek('end')`.
- test-runner (headless, preview build): walks FR-6 to FR-9, FR-13 to FR-15 and FR-16 to FR-19.
  Covers deep links to all 27 routes in both modes, back and forward, and the keyboard path. FR-19 runs
  with WebGPU and WebGL2 stubbed out. Code split: the gz total of dist/index.html's entry script plus
  its modulepreload files is <=200 KB and contains no three.js (grep `WebGPURenderer`). `?mode=simple`
  and reduced-motion loads request no 3D chunk and create no canvas. A default build has no `__hall`.
- perf-auditor: headless Lighthouse with `?mode=simple` on `/`, `/court`, every room, `/projects/data`
  and two exhibit pages. Accessibility must be 100 on each, and LCP and CLS are reported. Needs a
  pinned `lighthouse` devDependency (lead).

## Out of scope
Walk-ins, GSAP, the shot, input/audio, mute, the `#debug` panel, fonts (system fallback stacks for now), CSS transitions beyond ADR-002.

## Decisions (Darian 2026-12-20)
- Motion choice memory: (a) sessionStorage `hall:mode`, kept for the tab and forgotten on close.
- `/` in M2 motion mode: (a) a placeholder front door with only "Skip to the court" until M3.
- Jumbotron personal entry reads "Shoot-around" (id stays `personal`); the label comes from
  `ROOM_NAMES` (m2-c-content.md).
