# ADR-003: Dark to crowd (amends ADR-002 "Lights on for one", allows grain)

**Date:** 2026-12-24   **Status:** accepted (Darian 2026-12-24)

## Context
Darian, 2026-12-24: the court "looks so plain right now, and not too.. enticing". He asked for "a clean and beautiful arena... shooting in the dark transition to a bright crowded court... and for personal interest it goes back to the alone shoot-around court", and asked the lead to shape the story. The same day he approved pulling subtle grain and vignette forward for the court (M3-L).

This collides with ADR-002 in three places:
- Its concept is an empty arena ("the house lights are off").
- Its 3D art direction says "No grain, chromatic aberration or lens dirt".
- The PRD summary says a make "lights up an empty arena".

Still fixed:
- Honest beats impressive: basketball flavour lives in the staging, never in the facts.
- Black fog, the room palettes, no green.
- Budgets: 1.5 MB per room, 60 fps desktop / 30+ fps phone, simple mode Lighthouse a11y 100.
- The back-to-court rule: reverse the last beat in under a second.

## Options
| Option | Measured | Pros | Cons |
| --- | --- | --- | --- |
| A. Keep "Lights on for one": the arena stays empty after the make | Built in M2/M3. Darian finds the court plain | No new geometry. The darkness is cheap | The reveal pays off with an empty room. It doesn't match Darian's direction |
| B. Dark to crowd, then alone again: dark gym for the shot, lit and full arena for the career, back to one light for personal interests | Not measured. Crowd v1 is measured in M3-L (budgets below) | The reveal has a payoff. The light carries a three-act story: the work nobody sees, the work in public, the person behind the résumé. It reuses the reveal levels and the key-light rule | Adds a crowd mesh and a mood change in M5. A crowd could read as a claim about fame if it's done loudly |
| C. Always crowded, broadcast feel | None | Instant energy | It's ADR-002's rejected option B again: hype tone, chrome competes with the work, no quiet moment for the shot or personal interests |

## Decision
Adopt B: the hall starts alone in the dark, fills with light and a stylised crowd on the make, and goes back to one key light for personal interests. Subtle grain and vignette are now allowed.

### The story, by place
1. **Front door: the work nobody sees.** Alone in a dark gym, one shot. The 2D door doesn't change.
2. **The make.** The house lights come up section by section, and the stands fill with them. Crowd v1 is in M3-L: a new `crowd` reveal level rises with the `house:*` beats inside the existing reveal length. It is not a new beat label. *Amended 2026-12-25 (Darian):* the order is beams bank by bank, then the light ribbons, then the crowd, so `crowd` rises just after the `house:*` levels, still inside the existing reveal length.
3. **The public hall.** The court, the rafters and the career rooms (projects, work, research, press) are the work shown in front of people. The crowd lives in the arena bowl. Whether rooms hint at it (sound through the tunnel, for example) is decided in their M4/M5 look rounds. By default, rooms get no crowd meshes.
4. **Personal interests: the person behind the résumé** (shoot-around, M5). The house lights and the crowd fade back to the single key light. Alone again, shooting for fun. "Back to court" brings the crowd back fast, reversed in under a second (PRD back-to-court rule). A deep link to `/personal` arrives in the alone state. A deep link to `/court` arrives lit and full.

### The crowd is a staging device, not a statement about Darian
- Stylised and honest: dark silhouettes and/or small phone-light points. No faces, no real people, no names, signs, banners or text.
- No cheering text, attendance numbers, or claims about fame or audience, in the canvas or in HTML.
- Colours come from the court palette on black (silhouettes near black, phone lights from the key-light white). No green.
- It fills like a light: lit or faded in place, never `scale(0)` pop-ins (banned default).

### Budgets and tiers
- **Geometry:** one instanced silhouette mesh (one draw call), plus at most one instanced or points draw for phone lights. The geometry is procedural, so it adds 0 asset bytes. Any CC0 card atlas counts toward the 1.5 MB court budget.
- **Instance caps** (starting values, measured in M3-L):
  - high: <=2,000 silhouettes and <=20k triangles for the crowd;
  - medium: <=1,000;
  - low: sparse phone-light points (<=300) or none.
  - Round court (M5-C, 2026-12-27): silhouettes / phone lights at most 2,000 / 1,400 on high, 1,200 / 900 on medium, 800 / 600 on low, 8 triangles each.
  - It must hold 60 fps desktop / 30+ fps on a mid-range phone.
- **Motion:** an optional gentle idle runs in the vertex shader from one time uniform, with no per-instance CPU work per frame. A level change updates uniforms only and never rebuilds a material.
- **Sound:** crowd sound stays in M6, as already scoped.
- **Reduced motion and simple mode:** with `reducedMotion` the crowd is static. Simple mode has no canvas, so no crowd, and its content is unchanged.

### Amendments to ADR-002
- The concept line "the house lights are off" now covers the front door and personal interests. The court after the make is lit and full.
- "No grain, chromatic aberration or lens dirt" becomes: subtle grain plus vignette is allowed as one merged TSL node in the existing pipeline, tier-gated (low: vignette on, grain off), static under reduced motion. Chromatic aberration and lens dirt stay banned.
- Unchanged: black fog in every room, the room palettes, one key spot per room, type, components and simple mode.

## Consequences
- **Contract** (lead): `RevealLight` gains `'crowd'`, starting in M3-L. Every level is 1 after `init`, so skips and deep links arrive full. M5 will need a way to dim the court to "alone" for `/personal`. Its contract is specced in M5.
- **PRD lines for the lead to amend after approval:**
  - line 7, Summary: "a make lights up an empty arena" becomes the arena lighting up and the stands filling;
  - Storyboard 2, steps 1 and 4: the stands fill with the house lights; the end frame is full;
  - Storyboard 3, Shoot-around (line 93): the house lights and the crowd fade to one key light on entry, and "Back to court" restores them in under a second;
  - Look and feel: one line for the dark, crowd, alone arc.
- **Plan:** M3-L adds crowd v1 (static or gently idling, filled by the reveal). The shoot-around "alone" return is an M5 task.
- **Revisit if:**
  - the crowd costs more than about 1 ms of frame time on the mid-range phone (cut instances, or use points only);
  - testers read it as bragging (more abstract, fewer figures);
  - the court still reads plain after M3-L round 3.
