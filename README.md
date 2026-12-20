# Hall of Fame portfolio

Darian's portfolio as a basketball Hall of Fame. Built with Claude Code and a team of subagents.

Start here:
1. `docs/PRD.md`: what we're building.
2. `docs/BUILD_PLAN.md`: how we build it. Begin at Phase 0.
3. `CLAUDE.md`: the rules every Claude Code session follows.
4. `docs/install-skills.md`: every skill and MCP install command, by wave.
5. `prompts/main-session.md`: paste into the lead Claude Code session to run the build.
6. `prompts/kickoffs.md`: copy-paste prompts for each milestone.

The subagents are in `.claude/agents/`; the folder guard is `.claude/hooks/guard-paths.mjs`.

## Commands
Node 22 (`.nvmrc`). Install with `npm ci`.

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript, strict |
| `npm run lint` | ESLint |
| `npm run test` | Vitest unit tests |
| `npm run e2e` | Playwright, desktop 1280x800 and portrait 390x844 |
| `npm run build` | Static build to `dist/` |
| `npm run preview` | Serve `dist/` over HTTPS |

## Preview on your phone
1. `npm run build`, then `npm run preview -- --host`.
2. On a phone on the same Wi-Fi, open the `https://<Mac LAN IP>:4173` address Vite prints.
3. Accept the self-signed certificate warning once. HTTPS matters: WebGPU only runs in a secure
   context, so a plain `http://` LAN address would silently fall back to WebGL.

Hosting is decided last (M7); nothing here deploys.
