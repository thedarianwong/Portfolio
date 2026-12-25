# Skills lock

Darian installs every skill himself after reading its SKILL.md and scripts. Record the commit each
one was installed from; update only after reviewing the diff. Agents never install skills.
Install commands for every wave: docs/install-skills.md.
Wave 1 was installed by copying each skill folder from a reviewed clone at the commit below
(not `npx skills add`), so the installed files are exactly the reviewed ones.

| Wave | Skill | Repo | Commit | Installed | Read by Darian |
| --- | --- | --- | --- | --- | --- |
| 1 | threejs-fundamentals, -geometry, -materials, -lighting, -animation, -interaction, -loaders, -asset-pipeline, -performance | cloudai-x/threejs-skills | 0e181866f095b5f06d005133876e926515390d95 | 2026-12-19 | Claude read; Darian approved |
| 1 | webgpu-threejs-tsl | dgreenheck/webgpu-claude-skill | af2319bd01bb7cc881267a9ef42cafdaf5e9029d | 2026-12-19 | Claude read; Darian approved |
| 1 | gsap-core, gsap-timeline, gsap-plugins, gsap-performance | greensock/gsap-skills | aed9cfd3277740755f6bfc1155c7aa645403b760 | 2026-12-19 | Claude read; Darian approved |
| 1 | frontend-design | anthropics/skills | c82f95bc9d46711013adb11f692bcd915f559ce0 | 2026-12-19 | Claude read; Darian approved |
| 1 | playwright-cli | microsoft/playwright-cli | d699ce8a1bab86b75e25caf3c465b821b1ca24a1 | 2026-12-19 | Claude read; Darian approved |
| 2 | game-feel, camera-systems | gamedev-skills/awesome-gamedev-agent-skills | 2edd54a2af7234030770e862b155057df79988be | 2026-12-24 | Claude read; Darian approved |
| 2 (declined) | input-systems | gamedev-skills/awesome-gamedev-agent-skills | | not installed | Darian declined 2026-12-24: Godot gamepad rebinding, not our pointer/touch input |
| 2 | threejs-debug-profiler | majidmanzarpour/threejs-game-skills | def2d5b2525bde4cfc1a4f4be33049f7a09c60c9 | 2026-12-24 | Claude read; Darian approved |
| 2 | threejs-qa-release (SKILL.md + references/ only; scripts/ and agents/ left out) | majidmanzarpour/threejs-game-skills | def2d5b2525bde4cfc1a4f4be33049f7a09c60c9 | 2026-12-24 | Claude read; Darian approved as reference docs only. Its canvas inspector and threejs-game-director hooks do not apply; our harness is `window.__hall.seek` |
| 2 (declined) | skill-creator | anthropics/skills | | not installed | Darian 2026-12-24: use the built-in anthropic-skills:skill-creator (lead only) |
| 2 | hall-director | ours (written with skill-creator) | | | |
| 2 (optional, declined) | motiscope | KumarSashank/motiscope | | not installed | Darian 2026-12-24: skip for now; not read |
| 3 | web-quality-audit, performance, core-web-vitals, accessibility | addyosmani/web-quality-skills | | | |
| 3 | web-design-guidelines | vercel-labs/agent-skills | | | |
| 3 | ui-sound-design | dannyjpwilliams/ui-sound-design-skill | | | |
| 3 | hall-content | ours (written with skill-creator) | | | |

MCP servers (M6): Chrome DevTools MCP (ChromeDevTools/chrome-devtools-mcp); official Blender MCP
(Blender 5.1+, runs with Blender on Darian's computer).

Do not install: other all-in-one Three.js skills, React Three Fiber skills, threejs-game-director,
the paid generator skills, Rapier.

Also present, not in the plan (installed before this build): impeccable 4.0.4 (hooks not
registered; keep them off) and emil-design-eng. Older loose frontend-design SKILL.md moved to
Archive/claude-skills-old/.
