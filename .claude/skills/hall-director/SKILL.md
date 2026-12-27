---
name: hall-director
description: How to direct, build and tune a walk-in or room for the Hall of Fame portfolio, from treatment to rough version to dressing. Use this for any work on a walk-in, camera move, beat, room set, room lighting or walk sound in src/paths, src/scene/rooms or src/audio, when turning one of Darian's notes ("slower", "more build-up", "too dark") into a change, and when writing or reviewing a treatment or walk-in spec, even if nobody says "walk-in".
---

# Hall director

Darian directs, agents are the crew. The Walk of Fame (M4) was approved this way; other rooms copy the
method, not its look. The approved treatment (`docs/walkins/<room>/treatment.md`) and spec win over this file.

## Order of work
1. **Treatment:** one sentence for the moment, then a shot sheet with movement, light, camera and sound per
   beat (`docs/walkins/_treatment-template.md`). Darian approves it before any code.
2. **Rough version:** plain shapes at real scale, with the real camera, timing and light cues. Judging
   timing on a dressed set wastes the dressing when the timing changes.
3. **Darian's notes,** from their phone. Expect 2 to 4 rounds.
4. **Dressing:** materials, light, HTML, sound. About 3 look rounds at most.
5. The room's simple-mode version ships in the same PR.

## What Darian likes
- Build-up: dark first, then one clear moment, then calm. The room is revealed, not found lit.
- A real walk through the place, not a zoom. Things pass on the left and right, on a phone too.
- One smooth move from the court into the tunnel, for every room, even when the tunnel is out of frame.
- Short black: 0.5 s or less from the last tunnel light to the first light in the room.
- Simple on phones. Clickable things look clickable, and it is clear what the site shows.
- Every room has its own colours and theme (ADR-004). Red and gold belong to the Walk of Fame.

## Rules for a walk-in
- Under 9 s in total. The shared approach takes about 3.5 to 4.2 s, so the room gets the rest.
- First person: hands and feet at most. The room ends on a calm standing view, eyes at 1.6 m.
- A GSAP timeline with beat labels, ending on `end`. Any input skips to `end`. Labels are both the seek
  points for captures and the words Darian uses in notes.
- The place swaps only while every light is at 0, so nobody sees the seam.
- Speed matches across the swap, and camera damping stays on. Nothing with weight moves on a linear ease.
- Turning stays under 150 degrees a second, and the camera stays 0.3 m clear of solid things.
- Reduced motion: lights only, no camera movement on screen, no shake.
- Nothing scales up from 0. Things slide, swing, unroll or light up.

## Light
One key light per room, with the rest falling to shadow. No flat ambient-only light. With every `room:*`
level at 0 the room renders fully black, or the swap shows. At `end` the room is bright enough to read:
dark is for the build-up.

## Where the numbers live
Start from the header of `src/paths/_template.ts`; it lists the steps for adding a room. Every value Darian
might change sits in `WALK_TUNING.<room>` in `src/paths/tuning.ts`, so one note changes one number. Look
values sit in one object per room.

## Turning a note into a change
| Note | Change |
| --- | --- |
| Wider / tighter | `lens` (vertical field of view) |
| Higher / lower | camera height (`position.y`) |
| More build-up | a longer beat before the moment, not a slower everything |
| Hold | the seconds of that beat |
| Snappier / softer | the ease on that beat |
| Handheld | smooth noise on position and rotation |
| Harder hit | shake trauma (squared, decaying) |
| Too dark | the light cue's level or start time first, then the key light |

Change one parameter per note and report the old and new value. If a note needs more than that, say so
before changing it, so Darian can still tell which change they are judging.

## Check before showing Darian
- Captures at every beat label, 1280x800 and 390x844, through `window.__hall.seek(label, room)`.
- WebGPU and WebGL 2 (`?forceWebGL=1`), headless Chromium with `channel: 'chromium'`. Read the console:
  M4's pre-warm failed on WebGPU only.
- On the phone size, the moment itself is in frame, not only the end view.
- Skip in the middle, back to court, and a deep link each land on the right view.
- No facts, crests, logos or player likenesses that Darian didn't provide.
