# Progress

The lead updates this after every step. A new session reads it first and resumes from "Next".
Keep it short: current state, not history. Finished milestones collapse to one line.

## Now
- Milestone: M2 Skeleton. Lanes C (#8), B (#9), A (#10) merged 2026-12-20. Wiring on feature/m2-wire.

## Next
1. feature/m2-wire: test-runner FR walk (Navigation, Exhibits, Simple mode, all 27 routes, both modes),
   perf-auditor Lighthouse on simple mode (a11y 100), review, PR.
2. M2 gate: real-phone test (`npm run preview -- --host`) + a11y 100 in simple mode. STOP for Darian.
3. Carry to M3: popstate to `/` in motion goes to frontDoor (decide); shot module emits `shot:made`.
4. Carry to M6: 3D chunk 234.6 KB gz (lazy bloom); work room dark, tunnel legibility (look rounds).

## Tasks in this milestone
| ID | Task | Owner | Branch | Status |
| --- | --- | --- | --- | --- |
| M2-0 | Contracts, shell, harness pages | lead | feature/m2-0-contracts | merged #7 |
| M2-C | Prerender, markdown, no-JS | content-dev | feature/m2-c-content | merged #8 |
| M2-B | State, router, panels, simple mode | ui-dev | feature/m2-b-ui | merged #9 |
| M2-A | Primitive scene, tiers, rig, picking | scene-dev | feature/m2-a-scene | merged #10 |
| M2-U | UI fixes before gate (spec below) | ui-dev | feature/m2-ui-fixes | building |
| M2-W | Wire lanes in src/main.ts, tabindex, lighthouse | lead | feature/m2-wire | checking |

### M2-U spec (lead, Darian approved 2026-12-20)
1. Phone simple mode (390x844): no title clips its chip (e.g. "SFU Malaysia-Singaporean Club"); wrap instead. The
   jumbotron takes at most ~1/4 of the first screen (compact grid or collapsed list); a11y 100 holds.
2. Early Tab: the motion toggle and bar controls exist synchronously at mountUi, before any async page render,
   so the first Tab after load reaches them in order. Test it.
3. FR-12 changed: in motion mode every PICK of a room from the court goes to `walkIn` (no visited shortcut);
   update machine + tests. Deep links and popstate still never land on walkIn. Owner ui-dev, src/state+src/ui+tests/ui.

## Decisions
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

## Done
- M1 Scaffold: scaffold, contracts, content schema, ADR-001 (WebGPU + TSL), ADR-002 (PR #1-#5). Gate approved 2026-12-20.

## Notes for the next session
- Docs still say `main` and `<milestone>/<task>` branches; the decisions above override that.
- playwright-cli's SKILL.md suggests `npm install -g @playwright/cli`; use the local devDependency
  (`npx playwright cli`) instead, no global installs.
- impeccable (hooks unregistered, keep off) and emil-design-eng are extra skills, not in the plan.
- Run commands in worktrees via subshells `(cd W && ...)`; a bare `cd` moves the session (and agents) there.
- Browser checks headless only. Verify agents' test counts yourself (M1-3 reported 8/0, was 8/52).
- E2E uses port 4317 and dist-e2e/ via HALL_OUT_DIR; preview has a clean-URL middleware (merged with M1-3). appType mpa: M2 router must not rely on SPA fallback in dev.
