# Progress

The lead updates this after every step. A new session reads it first and resumes from "Next".
Keep it short: current state, not history. Finished milestones collapse to one line.

## Now
- Milestone: M1 Scaffold (Phase 0 verified 2026-12-19)
- Step: spec-writer drafting M1-1 to M1-4 specs.
- Waiting on Darian: spec approval (next); setup commit + push of feat/portfolio before first build.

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
1. Darian approves M1 specs in docs/specs/.
2. Setup commit on feat/portfolio (when Darian says): CLAUDE.md, docs/, prompts/, .claude/,
   .gitignore, README, my-portfolio/ removal. Worktrees only see committed files.
3. feat/portfolio pushed to origin so PRs can target it.
4. Build M1-1 (lead), then M1-2, M1-3, M1-4 lanes per spec order.

## Tasks in this milestone
| ID | Task | Owner | Branch | Spec | Status |
| --- | --- | --- | --- | --- | --- |

## Decisions
- Stay in this repo. Integration branch is feat/portfolio (acts as main for the build).
- Task branches: feature/<milestone>-<task> (e.g. feature/m1-1-scaffold), cut from feat/portfolio,
  PRs target feat/portfolio. Darian reviews and merges per milestone in batches; agents never merge.
- Skill installs: lead reads each skill, Darian gives an explicit yes, then lead copies the reviewed
  commit into .claude/skills/ and pins it.
- No commits or pushes until Darian asks.
- Preview: local HTTPS via @vitejs/plugin-basic-ssl (`npm run preview -- --host`), phone on same
  Wi-Fi. No Cloudflare in M1; hosting is decided last (M7). Fold into M1-1/M1-4 specs.
- Design direction beyond PRD "Look and feel" is not set yet; proposed as a design brief before M2.

## Done
- (one line per finished milestone, with its gate result)

## Notes for the next session
- Docs still say `main` and `<milestone>/<task>` branches; the decisions above override that.
- playwright-cli's SKILL.md suggests `npm install -g @playwright/cli`; use the local devDependency
  (`npx playwright cli`) instead, no global installs.
- impeccable (hooks unregistered, keep off) and emil-design-eng are extra skills, not in the plan.
