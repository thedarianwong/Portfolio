# Progress

The lead updates this after every step. A new session reads it first and resumes from "Next".
Keep it short: current state, not history. Finished milestones collapse to one line.

## Now
- Milestone: M1 Scaffold. M1-1, M1-2, M1-3 merged (PR #1, #3, #4); ADR-002 accepted (PR #2).
- M1-4: phone tested 2026-12-20 (iPhone Safari, model to confirm): all paths ~58.8 fps; first frame
  A 240 ms, A-forced-WebGL 161 ms, B 1186 ms. Rule says keep WebGPU + TSL. spec-writer drafting
  ADR-001 on feature/m1-docs-adr-001 (main checkout). Spike servers :4173/:4174 still running.

## Next
1. ADR-001 + PROGRESS -> docs PR. Close both spike branches unmerged, stop spike servers, remove worktrees.
2. M1 gate: Darian approves. Then /clear and paste prompts/main-session.md.
3. M2 must code-split the 3D chunk away from the front door (A is 249.5 KB gz; budget is JS before the shot).

## Tasks in this milestone
| ID | Task | Owner | Branch | Spec | Status |
| --- | --- | --- | --- | --- | --- |
| M1-1 | Scaffold | lead | feature/m1-1-scaffold | docs/specs/m1-1-scaffold.md | merged (PR #1) |
| M1-2 | Contracts | lead | feature/m1-2-contracts | docs/specs/m1-2-contracts.md | merged (PR #3) |
| M1-3 | Content schema | content-dev | feature/m1-3-content-schema | docs/specs/m1-3-content-schema.md | merged (PR #4) |
| M1-4 | Renderer spike A/B | scene-dev | feature/m1-4-spike-webgpu / -webgl | docs/specs/m1-4-renderer-spike.md | phone PASS, ADR-001 drafting |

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
- Run commands in worktrees via subshells `(cd W && ...)`; a bare `cd` moves the session (and agents) there.
- Browser checks headless only. Verify agents' test counts yourself (M1-3 reported 8/0, was 8/52).
- E2E uses port 4317 and dist-e2e/ via HALL_OUT_DIR; preview has a clean-URL middleware (merged with M1-3). appType mpa: M2 router must not rely on SPA fallback in dev.
