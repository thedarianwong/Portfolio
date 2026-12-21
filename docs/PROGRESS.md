# Progress

The lead updates this after every step. A new session reads it first and resumes from "Next".
Keep it short: current state, not history. Finished milestones collapse to one line.

## Now
- Milestone: M2 Skeleton. Specs approved 2026-12-20 (1a sessionStorage, 2b "Shoot-around" label, 3a placeholder front door). M2-0 PR open.

## Next
1. Darian merges the M2-0 PR. Then start lanes C, B and A in parallel, each from feat/portfolio.
2. Lane C hand-off must add: `scripts/prerender.ts` mainPattern and its guard match `<main id="simple"[^>]*>`,
   with a unit test where tabindex="-1" is present.
3. Code-split: <=200 KB gz JS before the shot is playable (spike A was 249.5 KB).

## Tasks in this milestone
| ID | Task | Owner | Branch | Spec | Status |
| --- | --- | --- | --- | --- | --- |
| M2-0 | Contracts + index.html shell + harness pages + happy-dom | lead | feature/m2-0-contracts | (in A/B/C specs) | PR open |
| M2-C | Prerender, markdown, no-JS check | content-dev | feature/m2-c-content | docs/specs/m2-c-content.md | approved, waits on M2-0 |
| M2-B | State, router, panels, simple mode, wiring list | ui-dev | feature/m2-b-ui | docs/specs/m2-b-ui.md | approved, waits on M2-0 |
| M2-A | Primitive sets, tiers, rig, picking | scene-dev | feature/m2-a-scene | docs/specs/m2-a-scene.md | approved, waits on M2-0 |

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

- M2-0: `main#simple` ships without tabindex="-1" because the current prerender matches `<main id="simple">`
  literally. Lane C's fillShell must accept attributes on main; the lead adds tabindex="-1" in feature/m2-wire.
  Pinned lighthouse devDependency also lands in feature/m2-wire.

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
