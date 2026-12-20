# Progress

The lead updates this after every step. A new session reads it first and resumes from "Next".
Keep it short: current state, not history. Finished milestones collapse to one line.

## Now
- Milestone: M1 Scaffold (Phase 0 verified 2026-12-19)
- Step: M1-1 PR #1 open (CI running). ADR-002 accepted.
- Waiting on Darian: merge PR #1; then a small docs PR (ADR-002 + spec revisions).

## Phase 0 status
- [x] Eight agents, guard-paths.mjs and settings.json copied from the starter kit (read, unchanged).
- [x] Folder guard script tested directly: 7/7 cases (allowed, other folder, `..`, look-alike,
      absolute outside, root file).
- [x] Wave 1 skills installed (16), pinned in docs/decisions/skills-lock.md.
- [x] .gitignore: .claude/ now tracked except worktrees and settings.local.json; kit entries added.
- [x] Branch renamed feat/hall-of-fame -> feat/portfolio.
- [x] All eight agents load as Agent types. Live test: ui-dev write to src/scene/test.ts was
      blocked by the hook with the folder message; no file created.
- [x] `gh` installed and authenticated; Node v22.23.2.

## Next
1. M1-1: test-runner -> reviewer (sonnet) -> PR into feat/portfolio.
2. After M1-1 merges: M1-2 (lead) then M1-3 (content-dev); M1-4 lanes A and B in parallel.

## Tasks in this milestone
| ID | Task | Owner | Branch | Spec | Status |
| --- | --- | --- | --- | --- | --- |
| M1-1 | Scaffold | lead | feature/m1-1-scaffold | docs/specs/m1-1-scaffold.md | PR #1, check+review PASS |
| M1-2 | Contracts | lead | feature/m1-2-contracts | docs/specs/m1-2-contracts.md | approved |
| M1-3 | Content schema | content-dev | feature/m1-3-content-schema | docs/specs/m1-3-content-schema.md | approved |
| M1-4 | Renderer spike A/B | scene-dev | feature/m1-4-spike-webgpu / -webgl | docs/specs/m1-4-renderer-spike.md | approved |

## Decisions
- Stay in this repo. Integration branch is feat/portfolio (acts as main for the build).
- Task branches: feature/<milestone>-<task> (e.g. feature/m1-1-scaffold), cut from feat/portfolio,
  PRs target feat/portfolio. Darian reviews and merges per milestone in batches; agents never merge.
- Skill installs: lead reads each skill, Darian gives an explicit yes, then lead copies the reviewed
  commit into .claude/skills/ and pins it.
- Setup commits made and feat/portfolio pushed 2026-12-19 (Darian: "start now").
- Content: PRD placeholders as-is (rookie jersey no chip, SFU Surge etc.); final content sweep in M7.
- M1-4: CC0 GLB allowed; spike branches close unmerged after ADR-001; phone model asked at test time.
- Debug hook: dev and local preview builds only, not production.
- Preview: local HTTPS via @vitejs/plugin-basic-ssl (`npm run preview -- --host`), phone on same
  Wi-Fi. No Cloudflare in M1; hosting is decided last (M7). Fold into M1-1/M1-4 specs.
- ADR-002 design direction "Lights on for one" accepted 2026-12-19 with all three proposals
  (locker violet, jersey-twill titles, chip scheme). RoomPalette type added to M1-2 contracts.

## Done
- (one line per finished milestone, with its gate result)

## Notes for the next session
- Docs still say `main` and `<milestone>/<task>` branches; the decisions above override that.
- playwright-cli's SKILL.md suggests `npm install -g @playwright/cli`; use the local devDependency
  (`npx playwright cli`) instead, no global installs.
- impeccable (hooks unregistered, keep off) and emil-design-eng are extra skills, not in the plan.
