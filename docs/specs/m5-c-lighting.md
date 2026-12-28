# M5-C lighting: what the review found, what we change

**Status:** review by a scene-dev acting as lighting director, 2026-12-27, asked for by Darian. Read-only; values are estimates, to be judged by eye. **Mood stays:** a dark arena with the house lights up, dramatic, never flat.

**Verdict:** the front half works: one clear key, a lamp-lit floor, coloured pools at the tunnels. The back half goes nearly black, things float, and the floor turns olive in the dark.

| # | Problem | Change |
| --- | --- | --- |
| 1 | The key hangs over the front, so the back (Film, Press) is dark | `COURT_LOOK.key`: `at` [2,15,4] to [0,16,0], `to` [0,0,-1.5] to [0,0,0], `angle` 0.5 to 0.66, `intensity` 700 to 760; plus a wide, faint warm pool in the floor |
| 2 | Floor reads olive or teal in the dark; some shirts are teal | `floorStreak.color` to [0.9,0.85,0.95], `floor.warmGlow` 0.012 to 0.03, teal shirts to orange |
| 3 | Nothing sits on the floor | Contact shadows under benches, tables, hoops, courtside chairs; all tiers, 0.7 on low, about 0.35 on medium and high; still one draw |
| 4 | Beams stop in the air | Soft light pools on the floor where the beams point: 12 / 8 / 4 on high / medium / low, one draw |
| 5 | Tunnel washes read as fog | Spill 0.55 to 0.4, halo 0.3 to 0.18, radius 8 to 6, wash 0.28 to 0.18; Press capped at 0.2 |
| 6 | Furniture glows with no source | Less even glow. **Lead's change to the proposal:** the light comes from above, so tops may stay brightest; shade by direction (up-facing parts take the key's colour, sides fall off, a little floor bounce low down) |
| 7 | The floor shows no reflections | A streak for the jumbotron, on medium and high also the four tunnels, stronger at low angles |
| 8 | Everything is blue | Lamps to [0.86,0.92,1], beams to [0.78,0.84,1] |
| 9 | Rafters jerseys glow | Their own light 0.8 to 0.55, model tint 1.1 to 0.7 |
| 10 | Roof glows blue | 0.07 to 0.04 |

**Don't touch:** the reveal's order and levels, the key's contrast with the dark around it, the pools at the tunnel mouths, the painted crowd with its phone lights, truss and lamps, court lines, LED text, the ball, tone mapping, fog, vignette, grain.

**Checks:** black at 0 for every level; the front view keeps its contrast; the back half reads as the same arena, a step darker than the front; phones keep 60 fps; before and after sheets of all five stops at both sizes.
