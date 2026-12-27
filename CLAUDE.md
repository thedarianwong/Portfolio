# Hall of Fame portfolio

Darian's portfolio as a basketball Hall of Fame. Read `docs/PRD.md` (what to build) and
`docs/BUILD_PLAN.md` (how we build it) before any change.

## Who decides
- Darian approves every spec and is the only one who merges. Agents never merge, push to main,
  install skills, add paid services or API keys, or touch secrets.
- The lead session owns root files: package.json, configs, CI, src/main.ts and src/types/.
- Specialist subagents live in .claude/agents/ and edit only their own folders (a hook enforces it).

## Stack
Vite + TypeScript (strict) + vanilla Three.js (pinned) + GSAP. No React or other UI framework.
Renderer: WebGPURenderer + TSL with WebGL 2 fallback, unless docs/decisions/ADR-001-renderer.md says
otherwise. Use the threejs.org llms.txt and the pinned version's docs; never use deprecated APIs.
The front door is a 2D canvas module with no Three.js import; Three.js and the court load in the
background while the visitor aims.

## Rules that never bend
- Honest status: chips use only the status list in src/data/schema.ts. Never invent facts about Darian.
- Point of view: walk-ins are first person from Darian's eyes (hands and feet at most, no avatar);
  rooms use a calm standing visitor camera.
- Motion contract: every walk-in is a GSAP timeline with beat labels ending on the label `end`; any
  input skips to `end`; simple mode shows the same content at the same URL with no canvas;
  prefers-reduced-motion starts in simple mode.
- Exhibit text is HTML, never drawn in the canvas. Two exceptions: project titles on the Walk of Fame flags
  (Darian 2026-12-26), which must also be in the page as HTML, and "YOU HAVE BEEN TRADED" on the Locker room
  walk-in's phone (Darian 2026-12-27).
- New exhibit = one entry in src/data/exhibits.ts + one content/<id>.md. No other file changes.
- Deep links skip the shot and walk-ins.
- Budgets: <=200 KB gz JS before the shot is playable; <=1.5 MB assets per room; LCP <=2.5 s;
  CLS <=0.1; 60 fps desktop, steady 30+ fps mid-range phone; Lighthouse a11y 100 in simple mode.
- $0: no paid services, trackers, cookies or third-party runtime scripts.

## Ownership
| Owner | Folders |
| --- | --- |
| lead | package.json, configs, .github/, src/main.ts, src/types/ |
| scene-dev | src/scene/, src/shot/, public/assets/, tests/scene/ |
| camera-dev | src/paths/, tests/paths/ |
| ui-dev | src/ui/, src/state/, src/input/, src/audio/, tests/ui/ |
| content-dev | src/data/, content/, scripts/ |
| test-runner | tests/e2e/, artifacts/ |
| spec-writer | docs/specs/, docs/decisions/ |
If a task needs a file outside your folders, or a contract change in src/types/, stop and report.

## How every task runs
spec (spec-writer) -> Darian approves -> build (owner, own worktree, branch <milestone>/<task>)
-> check (test-runner) -> review (reviewer) -> fix until pass -> PR -> Darian merges.
Two failed review rounds: rewrite the spec.
The lead's running state is docs/PROGRESS.md; the lead's operating prompt is prompts/main-session.md.

## Checking work
- Developers run `npm run lint`, `npm run typecheck` and `npm run test`. test-runner runs `npm run lint`, `npm run build`, size
  checks and browser checks. All must pass before review.
- Visual changes: Playwright captures at every beat label via `window.__hall.seek(label)`,
  desktop 1280x800 and portrait 390x844, as contact sheets in artifacts/<task>/.
- Attach the test report and contact sheets to the PR.
