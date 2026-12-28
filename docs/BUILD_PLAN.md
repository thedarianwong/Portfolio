# Hall of Fame portfolio: Claude Code build plan

Dec 19, 2026 · @Darian Wong

## How the build runs

Darian runs one main Claude Code session as the lead, and the lead hands work to eight specialist subagents defined in `.claude/agents/`. Developer subagents each work in their own git worktree and can only edit their own folders; a hook blocks everything else. At most 2–3 developers run at once, and nothing reaches `main` without a spec Darian approved, a test pass, an independent review and Darian’s merge.

- **Source of truth:** `docs/PRD.md` (what to build) and this plan (how).
- **Unit of work:** one task from a milestone spec in `docs/specs/`, one branch, one PR.
- **Parallel where it pays:** the renderer spike, the M2 skeleton lanes, and the room walk-ins. Sequential everywhere else.
- **Darian’s job:** approve specs, direct walk-ins (treatments and notes), merge. About 30–45 minutes per walk-in plus reviews.
- **Everything is in the starter kit:** `CLAUDE.md`, both docs, eight agent files, the folder-guard hook, settings, templates and prompts. Copy it into an empty repo and start at Phase 0.

## The team

Eight subagents, each a Markdown file in `.claude/agents/` with its own tools, model, preloaded skills and folder limits. The lead session (Darian plus Claude) calls them by name.

```
Spec (spec-writer) -> Darian approves? --changes--> back to Spec
                         | yes
                         v
Build (dev agent, own worktree) -> Check (test-runner) -> Reviewer passes?
      ^                                                    | fix list      | pass
      +----------------------------------------------------+               v
                                                              PR -> Darian merges
Two failed review rounds mean the spec was unclear: rewrite the spec.
```

Darian appears twice in every loop: approving the spec and merging the PR. Everything between is the agents.

| Agent | Can edit | Model | Preloaded skills | Worktree | Used in |
| --- | --- | --- | --- | --- | --- |
| `spec-writer` | `docs/specs/`, `docs/decisions/` | opus | none; reads the PRD | No | Start of every task |
| `scene-dev` | `src/scene/`, `src/shot/`, `public/assets/`, `tests/scene/` | sonnet | threejs-fundamentals, webgpu-threejs-tsl, threejs-performance; the rest on demand | Yes | M1 spike, M2, M3 shot, M5 sets, M6 assets |
| `camera-dev` | `src/paths/`, `tests/paths/` | opus | gsap-core, gsap-timeline; hall-director from M4; the rest on demand | Yes | M3 reveal, M4, M5 walk-ins |
| `ui-dev` | `src/ui/`, `src/state/`, `src/input/`, `src/audio/`, `tests/ui/` | sonnet | frontend-design; the rest on demand | Yes | M2, M3, M6 sound |
| `content-dev` | `src/data/`, `content/`, `scripts/` | haiku | hall-content | Yes | M1 schema, M2 pages, M7 content |
| `test-runner` | `tests/e2e/`, `artifacts/` | sonnet | playwright-cli; QA skills on demand | No | After every build |
| `reviewer` | nothing (read-only) | opus | web-design-guidelines | No | Before every merge |
| `perf-auditor` | `artifacts/` only | sonnet | web-quality-skills | No | M3, M6, every gate |

Models are a starting point: drop `camera-dev` to sonnet if usage runs short, and raise `scene-dev` to opus for the shot’s feel in M3. Skills from later waves are added to an agent’s list only after that wave is installed.

## Phase 0: one-time setup

About an hour, done by Darian before any agent writes code.

1. **Tools.** Node 22 LTS, git, Chrome, Claude Code, a GitHub account and a free Cloudflare account.
2. **Repo.** Create an empty GitHub repo (for example `hall-of-fame`), clone it, unzip the starter kit into it, and commit: `chore: starter kit`.
3. **Open Claude Code** in the repo folder and accept the workspace trust prompt. Agent hooks only run after this.
4. **Check the team.** Restart Claude Code and confirm all eight appear as agent types the lead can call (the `/agents` wizard was removed).
5. **Install wave 1 skills yourself**, reading each `SKILL.md` and any scripts before you run the command (exact commands in `docs/BUILD_PLAN.md` and below).
6. **Pin them.** Record each skill’s repo and commit in `docs/decisions/skills-lock.md`.
7. **Test the folder guard.** Ask: “Use ui-dev to create `src/scene/test.ts` with one comment.” It must be blocked with a message naming ui-dev’s folders. If it isn’t, stop and fix the hook before going on.
8. **Connect Cloudflare Pages** to the repo later, in M1, once there is a build.

```bash
# Wave 1 (scaffold). Read each skill first.
npx skills add cloudai-x/threejs-skills --skill threejs-fundamentals -a claude-code
npx skills add cloudai-x/threejs-skills --skill threejs-geometry -a claude-code
npx skills add cloudai-x/threejs-skills --skill threejs-materials -a claude-code
npx skills add cloudai-x/threejs-skills --skill threejs-lighting -a claude-code
npx skills add cloudai-x/threejs-skills --skill threejs-animation -a claude-code
npx skills add cloudai-x/threejs-skills --skill threejs-interaction -a claude-code
npx skills add cloudai-x/threejs-skills --skill threejs-loaders -a claude-code
npx skills add cloudai-x/threejs-skills --skill threejs-asset-pipeline -a claude-code
npx skills add cloudai-x/threejs-skills --skill threejs-performance -a claude-code
npx skills add dgreenheck/webgpu-claude-skill --skill webgpu-threejs-tsl -a claude-code
npx skills add greensock/gsap-skills --skill gsap-core -a claude-code
npx skills add greensock/gsap-skills --skill gsap-timeline -a claude-code
npx skills add greensock/gsap-skills --skill gsap-plugins -a claude-code
npx skills add greensock/gsap-skills --skill gsap-performance -a claude-code
npx skills add anthropics/skills --skill frontend-design -a claude-code
npx skills add microsoft/playwright-cli --skill playwright-cli -a claude-code
```

### Later waves and MCP servers

Install each wave when its milestone starts, reading every skill first, then uncomment the matching lines in the agent files.

```bash
# Wave 2 (before M3): game feel, debugging, and skill-creator for our own skills
npx skills add gamedev-skills/awesome-gamedev-agent-skills --skill game-feel -a claude-code
npx skills add gamedev-skills/awesome-gamedev-agent-skills --skill camera-systems -a claude-code
npx skills add gamedev-skills/awesome-gamedev-agent-skills --skill input-systems -a claude-code
npx skills add majidmanzarpour/threejs-game-skills --skill threejs-debug-profiler -a claude-code
npx skills add majidmanzarpour/threejs-game-skills --skill threejs-qa-release -a claude-code
npx skills add anthropics/skills --skill skill-creator -a claude-code

# Optional, inside Claude Code: motiscope (timing from reference clips)
/plugin marketplace add KumarSashank/motiscope
/plugin install motiscope@motiscope

# Wave 3 (before M6): audits and sound
npx skills add addyosmani/web-quality-skills --skill web-quality-audit -a claude-code
npx skills add addyosmani/web-quality-skills --skill performance -a claude-code
npx skills add addyosmani/web-quality-skills --skill core-web-vitals -a claude-code
npx skills add addyosmani/web-quality-skills --skill accessibility -a claude-code
npx skills add vercel-labs/agent-skills --skill web-design-guidelines -a claude-code
npx skills add dannyjpwilliams/ui-sound-design-skill --skill ui-sound-design -a claude-code

# MCP servers (M6), inside Claude Code: Chrome DevTools
/plugin marketplace add ChromeDevTools/chrome-devtools-mcp
/plugin install chrome-devtools-mcp@chrome-devtools-plugins
# Blender: official server, needs Blender 5.1+ and its add-on: https://lab.blender.org/mcp-server/
```

Two skills are ours and get written, not downloaded: `hall-director` at the start of M4 and `hall-content` before M7, both with skill-creator.

## The loop every task follows

Every task, large or small, goes through the same seven steps. Skipping a step is how drift starts.

1. **Spec.** `spec-writer` turns the task into `docs/specs/<milestone>-<task>.md`: goal, FRs covered, files touched, contract changes, acceptance checks, out of scope.
2. **Approve.** Darian reads it and says go, or edits it. No code before this.
3. **Build.** The owning developer subagent works in its own worktree on branch `<milestone>/<task>`, with unit tests. It runs only typecheck and unit tests; the build and browser checks are test-runner’s.
4. **Check.** `test-runner` runs typecheck, unit tests, build and Playwright captures (desktop and portrait contact sheets at every beat label) and writes `artifacts/<task>/report.md`.
5. **Review.** `reviewer`, never the author, checks the diff against the spec, `CLAUDE.md` rules and budgets, and returns pass or a numbered fix list.
6. **Fix.** The developer fixes; steps 4–5 repeat until pass. Two failed rounds means the spec was unclear: go back to step 1.
7. **Merge.** The lead opens the PR with the report and contact sheets attached. Only Darian merges.

### Prompts for the loop

```text
1  Use spec-writer to write the spec for task <ID> of <milestone> in docs/PRD.md.
   List the FRs it covers and the acceptance checks.

3  Spec docs/specs/<file>.md is approved. Use <agent> to build it on branch <branch>.
   Stay inside your folders. Stop and report if a contract in src/types/ must change.

4  Use test-runner to check branch <branch> against docs/specs/<file>.md.
   Capture contact sheets at every beat label, desktop and 390x844 portrait.

5  Use reviewer to review branch <branch> against its spec, CLAUDE.md and the budgets.
   Return PASS or a numbered fix list.

7  Open a PR for <branch> with the test report and contact sheets. Do not merge.
```

## Phase by phase

Each milestone lists its tasks, who builds them, which run in parallel, Darian’s part and the gate. Root files (`package.json`, configs, CI, `src/main.ts`, `src/types/`) belong to the lead session, never a subagent.

### M1 Scaffold (mostly sequential)

- **M1-1 Lead:** Vite + TypeScript strict, folder skeleton from the PRD, Vitest, Playwright config (a root file test-runner can’t edit), lint, GitHub Actions (typecheck, test, build). Scripts in package.json are named exactly typecheck, lint, test, e2e, build and preview, because the allowed commands in .claude/settings.json depend on those names.
- **M1-2 Lead:** contracts in `src/types/`: `Exhibit`, `RoomId`, state and event types, `SceneApi` (attach room, set quality, pick), `PathApi` (play, seek label, end frame), event bus names, and the window.\_\_hall debug hook (seek a beat label, read state) for development and preview builds only.
- **M1-3 content-dev:** `schema.ts`, placeholder exhibits from the PRD table, markdown stubs, `scripts/prerender.ts`.
- **M1-4 Renderer spike, two scene-dev runs in parallel:** lane A WebGPURenderer with TSL, lane B WebGLRenderer. Same test scene (court primitives, one GLB, one post effect). Measure gzipped JS and phone frame rate. `spec-writer` records the result as `docs/decisions/ADR-001-renderer.md`.
- **Darian:** approve specs, connect Cloudflare Pages (preview per branch), open both spike previews on your phone.
- **Gate:** preview opens on your phone; ADR-001 decided.

### M2 Playable skeleton (three lanes in parallel)

- **Lane A scene-dev:** arena and room sets in primitives, quality tiers, camera rig jumping to static end frames, picking that emits events.
- **Lane B ui-dev:** state machine, router and deep links, exhibit panels, jumbotron HTML fallback, simple mode, motion toggle, event bus.
- **Lane C content-dev:** prerendered static page for every route, markdown rendering, no-JavaScript check.
- **Lead:** wire lanes together in `src/main.ts` after merging in the order C, B, A.
- **Checks:** `test-runner` walks every FR in Navigation, Exhibits and Simple mode; `perf-auditor` runs Lighthouse on simple mode.
- **Gate:** real-phone test passes; accessibility 100 in simple mode.

### M3 Front door and reveal (install wave 2 first)

- **scene-dev:** `src/shot/outcome.ts` as a pure function with unit tests, and the front door as a lightweight 2D canvas (no Three.js) with the arc, hoop and net.
- **camera-dev:** background loading of the court during aim, the crossfade through the net into the 3D court, the reveal timeline (lights section by section).
- **ui-dev:** swipe and keyboard input, audio wrapper and first sounds, skip link, mute.
- **test-runner:** a bot playtest of simulated human swipes to report make rate within three tries.
- **Darian:** five friends play it on their phones.
- **Gate:** most testers make it within three tries; front door inside the JavaScript budget.

### M4 Template walk-in: Walk of Fame (sequential, director-led)

1. **Lead + skill-creator:** write the `hall-director` skill from the PRD’s director workflow, plus `docs/walkins/_treatment-template.md`.
2. **Darian:** treatment, 4–6 boards and blocking sketch in `docs/walkins/walk-of-fame/`.
3. **camera-dev:** greybox animatic; `test-runner` contact sheets; Darian gives notes (one note, one parameter). Expect 2–4 rounds.
4. **scene-dev:** dress the set (carpet, banners, three frames) after greybox approval.
5. **camera-dev:** extract the reusable pattern into `src/paths/_template.ts`.

- **Gate:** Darian approves the template.

### M5 The other rooms (two batches, up to three lanes each)

- **Batch A:** locker room (camera-dev: trade walk-in; scene-dev: two walls of lockers) and film room (second camera-dev run: chase-down and pull-back).
- **Batch B:** press room (camera-dev, calm walk), rafters retirement (camera-dev), shoot-around (scene-dev reuses the shot module; ui-dev wires the jumbotron).
- **Darian:** a treatment before each room; greybox notes; look notes.
- **Gate:** each room passes greybox review, then look review.

### M6 Polish (install wave 3 first)

- **perf-auditor:** DevTools traces and Lighthouse on a mid-range phone profile; turns findings into a fix list per owner.
- **scene-dev:** hero assets with the Blender MCP (Blender running on your computer) and gltf-transform. The round court's models come earlier, in M5-C.
- **ui-dev:** sound pass with ui-sound-design plus a few CC0 samples.
- **reviewer:** full accessibility and honesty pass.
- **Gate:** every budget met on a mid-range phone.

### M7 Content and launch

- **Darian:** send the final projects, experiences, interests and press links.
- **content-dev:** entries and story stubs; Darian edits every story.
- **reviewer:** honesty audit, every status checked against reality.
- **Gate:** Darian reads every exhibit and merges; the site goes live on Cloudflare Pages.

## Guardrails

Parallel agents are fast and messy unless the repo enforces the rules for them.

- **Folder guard.** Every developer agent has a `PreToolUse` hook on Edit and Write that runs `.claude/hooks/guard-paths.mjs` with its allowed folders. A write outside them exits with code 2, which blocks the edit and tells the agent why. Hooks in project agents only run after the workspace trust prompt is accepted.
- **Contracts first.** `src/types/` is the lead’s. If a developer needs a contract change, it stops and reports instead of editing. The lead changes the contract, merges it, then lanes continue.
- **Worktrees branch from `main`.** A lane only sees what is already merged, so merge a lane before starting anything that depends on it. Claude Code removes a worktree that made no changes.
- **Merge order.** Data before UI before scene; within a batch, smallest diff first. Rebase the rest after each merge.
- **No nesting.** Every agent file disallows the `Agent` tool, so subagents can’t spawn their own subagents.
- **Fewer prompts, same safety.** Developer agents use `permissionMode: acceptEdits`, safe because the folder guard limits where edits land. Routine commands (`npm run test`, `build`, `typecheck`, Playwright) are allowed in `.claude/settings.json`; anything else still asks. Background subagents show their prompts in the main session.
- **Usage.** Each subagent has its own context and spends its own tokens, so three lanes burn usage roughly three times as fast. Keep to 2–3 lanes, run `test-runner` and `reviewer` one at a time, use `/clear` between tasks, and keep developers on sonnet unless a task needs more.
- **Don’t parallelize** when two tasks touch the same files, while a contract is changing, or during walk-in look rounds, where Darian’s attention is the bottleneck.
- **Agents never:** install skills, add paid services or API keys, touch secrets, or merge.
- **Agent teams** (an experimental Claude Code feature for sessions that message each other) aren’t needed here; subagents with worktrees cover this build.

## Models, effort and tokens

Each agent has its own model and effort in its file; the lead can override either for a single task when it spawns the agent (“use reviewer on sonnet for this small diff”). The per-task setting wins over the agent file.

| Agent | Model | Effort | Why |
| --- | --- | --- | --- |
| Lead (main session) | opus | medium | Orchestrates and integrates; keeps its own context small |
| `spec-writer` | opus | high | A wrong spec wastes every step after it |
| `scene-dev` | sonnet | medium | Raise to opus for the shot’s feel in M3 |
| `camera-dev` | opus | high | Timing and feel are the hardest part |
| `ui-dev` | sonnet | medium | Well-trodden web work |
| `content-dev` | haiku | low | Structured data entry |
| `test-runner` | sonnet | low | Runs checks and reports |
| `reviewer` | opus | high | Drop to sonnet for small diffs |
| `perf-auditor` | sonnet | medium | Measures and sorts findings |

### Token rules

- **Lean preloads.** A preloaded skill’s full text loads every time its agent starts, so each agent preloads only 1–3 core skills and calls the rest through the Skill tool when a task needs them.
- **Orchestration stays out of CLAUDE.md.** CLAUDE.md loads into every agent, so the lead’s instructions live in `prompts/main-session.md`, which only the lead reads.
- **Paths, not pastes.** The lead hands agents file paths and spec names, never file contents, and asks for reports of 15 lines or fewer.
- **One milestone per session.** The lead keeps `docs/PROGRESS.md` current after every step; at each gate, Darian runs `/clear` and the next session resumes from that file.
- **No duplicate checks.** Developers run typecheck and unit tests; only test-runner builds and drives the browser.
- **Fast path for tiny tasks.** A change under about 50 lines in one owner’s folders gets a five-line spec in PROGRESS.md instead of a spec-writer run, still approved by Darian.
- **Fewer lanes when usage is high.** Drop to one lane rather than letting a run stall halfway.

## Starter kit and kickoff prompts

The starter kit is a zip to unpack into the empty repo. Nothing in it is code for the site; it is the team, the rules and the docs.

```text
README.md                          start here
CLAUDE.md                          rules every session reads
.gitignore
prompts/main-session.md            the lead's operating prompt (paste-ready)
prompts/kickoffs.md                per-milestone prompts
docs/PRD.md                        what to build
docs/BUILD_PLAN.md                 this plan
docs/PROGRESS.md                   the lead's running state, for resuming
docs/install-skills.md             every skill and MCP install command, by wave
docs/content-intake.md             Darian's final content form (M7)
docs/specs/_spec-template.md       shape of every task spec
docs/walkins/_treatment-template.md  Darian's one-page treatment
docs/decisions/ADR-template.md     decision record
docs/decisions/skills-lock.md      skill repos and pinned commits
.claude/settings.json              allowed routine commands, denied secrets
.claude/hooks/guard-paths.mjs      folder guard for developer agents (tested)
.claude/agents/                    the eight subagents, with model and effort
```

### Kickoff prompts

```text
M1  Read CLAUDE.md, docs/PRD.md and docs/BUILD_PLAN.md. We are starting M1.
    Use spec-writer to write specs for M1-1 to M1-4. Stop for my approval.

M1 spike  Specs approved. Run two scene-dev subagents in parallel for M1-4:
    lane A WebGPURenderer + TSL, lane B WebGLRenderer, same test scene.
    Report gzipped JS size and build a preview for each.

M2  M1 is merged. Use spec-writer for M2 lanes A, B and C, using the
    contracts in src/types/. Stop for approval, then run scene-dev, ui-dev
    and content-dev in parallel, one lane each.

M3  Wave 2 skills are installed. Spec M3, then run scene-dev (shot),
    camera-dev (reveal) and ui-dev (input, audio) in parallel.

M4  Use the skill-creator skill to write hall-director from the PRD's
    director workflow. Then read docs/walkins/walk-of-fame/ and use
    camera-dev to build the greybox. Use test-runner for contact sheets.

Note  <beat label>: <one parameter change>. Example:
    pin: camera rises to 3.8 m, not 3.5 m.

M5  Treatments for <rooms> are in docs/walkins/. Spec batch A, then run
    the lanes in parallel, max three.

M6  Wave 3 skills are installed. Use perf-auditor for a full audit on a
    mid-range phone profile and split the fixes by owner.

M7  My final content is in docs/content-intake.md. Use content-dev to
    turn it into exhibits, then reviewer for an honesty audit.
```
