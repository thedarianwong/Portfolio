# Installing skills and MCP servers

Darian runs these himself, one wave at a time, after reading each skill's SKILL.md and any scripts.
Record each repo and commit in docs/decisions/skills-lock.md, then uncomment the matching skill
lines in .claude/agents/*.md only if the agent needs that skill on every task (preloads cost tokens
each time an agent starts; otherwise agents call the skill when needed). Agents never install skills.
If your version of the skills CLI rejects `-a`, use `--agent claude-code`.

## Wave 1: Phase 0, before M1
```bash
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

## Wave 2: before M3
```bash
npx skills add gamedev-skills/awesome-gamedev-agent-skills --skill game-feel -a claude-code
npx skills add gamedev-skills/awesome-gamedev-agent-skills --skill camera-systems -a claude-code
npx skills add gamedev-skills/awesome-gamedev-agent-skills --skill input-systems -a claude-code
npx skills add majidmanzarpour/threejs-game-skills --skill threejs-debug-profiler -a claude-code
npx skills add majidmanzarpour/threejs-game-skills --skill threejs-qa-release -a claude-code
npx skills add anthropics/skills --skill skill-creator -a claude-code
```
Optional, typed inside Claude Code (timing from reference clips):
```text
/plugin marketplace add KumarSashank/motiscope
/plugin install motiscope@motiscope
```

## Wave 3: before M6
```bash
npx skills add addyosmani/web-quality-skills --skill web-quality-audit -a claude-code
npx skills add addyosmani/web-quality-skills --skill performance -a claude-code
npx skills add addyosmani/web-quality-skills --skill core-web-vitals -a claude-code
npx skills add addyosmani/web-quality-skills --skill accessibility -a claude-code
npx skills add vercel-labs/agent-skills --skill web-design-guidelines -a claude-code
npx skills add dannyjpwilliams/ui-sound-design-skill --skill ui-sound-design -a claude-code
```

## MCP servers: M6
Chrome DevTools, typed inside Claude Code:
```text
/plugin marketplace add ChromeDevTools/chrome-devtools-mcp
/plugin install chrome-devtools-mcp@chrome-devtools-plugins
```
Blender: the official server needs Blender 5.1+ and its add-on; follow
https://lab.blender.org/mcp-server/

## Ours: written, not downloaded
- `hall-director`: start of M4, with skill-creator, from the director workflow in docs/PRD.md.
- `hall-content`: before M7, with skill-creator, from the content model and honesty rules.

## Do not install
Other all-in-one Three.js skills, React Three Fiber skills, threejs-game-director, the paid
generator skills (Tripo, Gemini, ElevenLabs), Rapier.
