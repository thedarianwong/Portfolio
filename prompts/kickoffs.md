# Kickoff prompts

Paste these into the lead Claude Code session. Replace anything in <angle brackets>.

## The loop (every task)
1. Use spec-writer to write the spec for task <ID> of <milestone> in docs/PRD.md. List the FRs it
   covers and the acceptance checks.
2. (Darian reads and approves the spec.)
3. Spec docs/specs/<file>.md is approved. Use <agent> to build it on branch <branch>. Stay inside
   your folders. Stop and report if a contract in src/types/ must change.
4. Use test-runner to check branch <branch> against docs/specs/<file>.md. Capture contact sheets at
   every beat label, desktop and 390x844 portrait.
5. Use reviewer to review branch <branch> against its spec, CLAUDE.md and the budgets. Return PASS
   or a numbered fix list.
6. Open a PR for <branch> with the test report and contact sheets. Do not merge.

## M1 Scaffold
Read CLAUDE.md, docs/PRD.md and docs/BUILD_PLAN.md. We are starting M1. Use spec-writer to write
specs for M1-1 to M1-4. Stop for my approval.

## M1 renderer spike
Specs approved. Run two scene-dev subagents in parallel for M1-4: lane A WebGPURenderer + TSL,
lane B WebGLRenderer, same test scene. Report gzipped JS size and build a preview for each. Then use
spec-writer to draft docs/decisions/ADR-001-renderer.md with the measurements.

## M2 Playable skeleton
M1 is merged. Use spec-writer for M2 lanes A, B and C, using the contracts in src/types/. Stop for
approval, then run scene-dev, ui-dev and content-dev in parallel, one lane each.

## M3 Front door and reveal
Wave 2 skills are installed. Spec M3, then run scene-dev (shot), camera-dev (reveal) and ui-dev
(input, audio) in parallel. Afterwards use test-runner for a bot playtest of the make rate.

## M4 Template walk-in
Use the skill-creator skill to write hall-director from the director workflow in docs/PRD.md. Then
read docs/walkins/walk-of-fame/ and use camera-dev to build the greybox. Use test-runner for contact
sheets.

## Director note
<beat label>: <one parameter change>.
Example: pin: camera rises to 3.8 m, not 3.5 m.

## M5 Other rooms
Treatments for <rooms> are in docs/walkins/. Spec batch A, then run the lanes in parallel, max three.

## M6 Polish
Wave 3 skills are installed. Use perf-auditor for a full audit on a mid-range phone profile and split
the fixes by owner.

## M7 Content and launch
My final content is in docs/content-intake.md. Use content-dev to turn it into exhibits, then
reviewer for an honesty audit.
