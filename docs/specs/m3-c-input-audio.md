# M3-C: Shot input (swipe and keyboard), audio and first sounds, skip link, mute

**Owner:** ui-dev   **Branch:** feature/m3-c-input-audio (cut from feat/portfolio, PR into feat/portfolio)   **Status:** approved (Darian 2026-12-24)
**Lane order:** starts after the M3-0 contract PR merges and runs in parallel with M3-A. It does not depend on M3-B.

## Goal
Turn swipes, mouse drags and a held Space key into `ShotGesture`s. Add a small Web Audio wrapper with
the first synthesized shot sounds, unlocked only by a user gesture. Ship the real skip link and a mute
control. Make sure simple mode and reduced motion never show the front door. PRD: FR-1, FR-4 (hint),
FR-5, FR-16, FR-17, FR-20, FR-21; ADR-002 "Skip link", "Persistent controls".

## Covers
- FRs:
  - FR-1: touch, mouse and keyboard can all shoot.
  - FR-4: the HTML hint after five misses.
  - FR-5: the skip link is visible from the first frame.
  - FR-16 and FR-17: there is no front door in simple mode or on a reduced-motion start.
  - FR-20: no sound before the first gesture, then low volume.
  - FR-21: mute, remembered for the visit.
  - FR-8: after a make or skip, popstate to `/` stays on the court (Decision (a)).
- Budgets: src/input, src/audio and the new src/ui files are in the entry chunk. They must not import
  `three`, `gsap`, src/shot or src/scene. Lane budget: src/input plus src/audio is <=10 KB gz. There are
  no audio files in M3, so assets are 0 bytes. CLS <=0.1. Lighthouse a11y stays at 100 in simple mode.

## Files (ui-dev folders only)
- `src/input/swipe.ts`: pointer events on the front-door canvas, which gets `touch-action: none`.
  - Drag up to aim. The angle comes from the drag vector. The power comes from the release speed,
    averaged over the last ~80 ms of samples (not the last two events) and divided by the viewport's short side.
  - Only the first pointer counts. A drag under 24 px, a `pointercancel` or Escape sends `onCancel`.
  - Use the game-feel skill for input forgiveness, but only in gesture smoothing. Never change outcomes.
- `src/input/keyboard.ts`: the keyboard path.
  - It is active only when focus is on the body or on the shoot control, never on other controls.
  - Holding Space sets the power. The power rises over about 1 s and then falls (ping-pong), so timing matters.
  - Left and Right arrows step the angle. Releasing Space shoots, and Escape cancels.
- `src/input/index.ts`: `createShotInput({ surface, control }): ShotInputApi`, as specified in M3-0
  (m3-a-shot.md). `setEnabled(false)` stops every gesture.
- `src/input/anyInput.ts`: `onAnyInput(fn): () => void` for skipping timelines. It listens for
  pointerdown, keydown (except keys that are only modifiers), wheel and touchstart. It is armed only
  after it is created, so the shot's own pointerup or keyup never skips the reveal.
- `src/ui/shotControls.ts`: the HTML front-door layer.
  - A focusable shoot control with visible instructions ("Hold Space to shoot, arrows to aim"), and
    an HTML power meter (`role="meter"`) for the keyboard.
  - A polite live region that announces "Swish", "In off the rim" or "Missed, try again".
  - The hint (`role="status"`) when `shot:taken.misses >= 5`.
  - All copy is draft until the type look pass.
- `src/ui/skip.ts`: replaces the M2 placeholder with the ADR-002 skip link, "Skip to the court".
  - It is styled as a link, bottom right, and sends `SKIP`. *Amended 2026-12-24 (Darian's phone test): it sits top-left, clear of the throwing area, and visibly reads "Skip ›". Its accessible name is still "Skip to the court" (ADR-002 amendment).*
  - It is visible in the same frame as the front-door canvas's first draw, and during `reveal`.
  - It is first in the tab order on the front door.
- `src/ui/mute.ts`: a "Sound" toggle with `aria-pressed`, top right next to the motion toggle.
  - It is visible in every state and in both modes.
  - It starts muted, and the unmute control is visible from the first frame (Decisions).
  - The choice is stored in sessionStorage `hall:muted`, like `hall:mode`.
- `src/audio/audio.ts`: `createAudio({ bus })`.
  - No `AudioContext` exists before the first trusted pointerdown, touchend or keydown. It is created
    or resumed inside that handler, which covers iOS.
  - Master gain is low (start at 0.25). Mute ramps the gain to 0 over 50 ms.
  - Audio is suspended in simple mode and in hidden tabs.
- `src/audio/sounds.ts`: synthesized sounds, with no samples:
  - a release whoosh on `shot:taken`;
  - a rim clank or swish-and-net on `shot:landed`;
  - a soft bounce on a miss.
  Each sound is <=600 ms and has no harsh clipping.
- `src/state/machine.ts` and `router.ts`: once a make or skip has happened in this page load, a
  popstate or NAVIGATE to `/` in motion mode resolves to `court`, never `frontDoor` (Decision (a)).
  Leave the URL handling to the router's existing rules.
- Tests in `tests/ui/`: `swipe` (synthetic pointer streams: angle, power normalisation, cancel,
  multi-touch), `keyboard` (Space ping-pong, arrows, focus gating), `anyInput` (arming), `audio`
  (no context before a gesture; mute persists; a fake context), `skip`, `mute` (DOM, happy-dom).

## Needs the lead
- Contract: `ShotGesture`, `ShotInputApi`, and the `shot:taken` and `shot:landed` events, all in the
  M3-0 PR (see m3-a-shot.md). Nothing else.
- Wiring, which is the lead's: bridging input to the front door, and `onAnyInput` to `skipToEnd`
  (wire steps 1 and 2 in m3-a and m3-b).

## Must not touch
src/types/, src/main.ts, index.html, package.json, src/shot/, src/scene/, src/paths/, src/data/,
content/, tests/e2e/. No `gsap`, no `window.__hall`, no cookies or localStorage, and no audio files.

## Acceptance checks
1. [ ] typecheck and test pass, with counts reported.
2. [ ] FR-1: pointer, touch and keyboard each produce one `onRelease` with angle and power in range.
       Space does nothing when focus is on the motion toggle, the mute toggle or the skip link.
3. [ ] FR-5 and FR-9 order: on the front door, Tab goes skip link, then shoot control, then the other
       controls. The skip link works by mouse, Enter and touch, and lands on `court`.
4. [ ] FR-20: no `AudioContext` is constructed on load, or before a trusted gesture, in any mode.
       After a gesture the master gain is <=0.25.
5. [ ] FR-21: a first visit starts muted, so a shot makes no sound until the visitor unmutes. Mute
       is visible in every state and in both modes. It survives a reload in the same tab, is forgotten
       in a new tab, and stops sound within 50 ms.
5b. [ ] Decision (a): after a make or skip, back to `/` in motion mode lands on `court`, not `frontDoor`.
6. [ ] FR-16 and FR-17: `/` with `?mode=simple`, or with reduced motion and no stored choice, requests
       no shot chunk, creates no canvas and no `AudioContext`, and shows the court page. Turning
       simple on during the front door goes to `court` and suspends audio.
7. [ ] `onAnyInput` ignores the shot's own release and fires once for the next input.
8. [ ] Imports (grep): only src/types and the lane's own folders. The report gives the gz size of src/input plus src/audio.
9. [ ] Visual (harness, headless, 1280x800 and 390x844): the front-door HTML layer at `idle`, while
       aiming with the keyboard meter, with the hint shown, and with mute on and off. The skip link
       matches ADR-002 and focus rings show.

## Bot playtest (test-runner, after wire step 1)
- A Playwright bot in tests/e2e plays N >= 200 seeded sessions at 390x844 (touch) and 1280x800 (mouse)
  through real pointer events.
- Each swipe is human-like: a slightly curved path, jitter, an angle spread around vertical, a range of
  flick speeds, and 2 to 6 intermediate moves.
- It reports the make rate on try 1, by try 2 and by try 3, the share of assisted makes, and a fixed
  keyboard-only run.
- Pass: the rate by try 3 meets the target Darian sets in open question (c) of m3-a-shot.md. The report goes in artifacts/m3-bot/.

## Out of scope
Drawing anything in the canvas, outcome tuning (M3-A), the reveal (M3-B), CC0 samples, crowd and
reveal sounds (M6), web fonts, and shoot-around input (M5).

## Decisions (Darian 2026-12-24)
- (a) Back to `/` in motion mode after the make or the skip stays on the court: one make is enough
  per visit. Before any make or skip, `/` is still the front door.
- (b) The front-door type look pass happens at the M3 gate with Darian, not in M6. It stays on the
  system stack (ADR-002), and this lane does not wait for it.
- Sound: simple synthesized sounds now, CC0 samples in M6, and a starting volume of 0.25. The site
  starts muted with a visible unmute control. This is stricter than FR-20's "sound plays after the
  swipe", by Darian's choice.
