# M3-N court nav check

Summary: PASS (with notes). Branch feature/m3-n-court-nav @ 3bf2de0.

- Build: typecheck pass; vitest 37 files / 428 pass; build pass.
- Size: entry chunk 13.02 KB gz vs 11.94 on feat/portfolio = +1.08 KB (budget +3). CSS 3.47 KB gz vs 3.11. No three/gsap import in src/ui or src/input. Scene chunk unchanged (237.71 KB gz).
- 1 pass. 2 pass (tests/e2e/court-nav.spec.ts, both viewports: 6 buttons >=44px, inside viewport, no overlap among buttons/Motion/Sound/hint, positions per table). 3 pass (one nav.jumbotron). 4 pass (buttons, 4 arrows, 3 swipes+right swipe). 5 partly: simple mode, room, modifiers, mouse drag, short/diagonal/edge swipes tested; text-field focus and multi-touch not e2e-tested (unit tests only).
- 6 pass: real picker, clicks at left sign -> /projects, right sign -> /work, jersey -> /education/langara-capilano, ball -> /personal.
- 7 partly: reveal timeline is not built and __hall.seek supports only `end`, so reveal labels dark/house/sign-press could NOT be captured. Front door shows no nav (skip visible); after skip and on deep link nav visible and skip hidden. Fade <=200 ms not measured.
- 8 pass visually (Back to court + collapsed dropdown). 9 pass: Lighthouse a11y simple and motion /court (see summary). 10 pass: size above, CLS 0 on court load. 11 captures done, except reveal beats. 12 not run (needs five friends).
- Risks: hint sits above the bottom row with a clear gap at 390 and 1280, no overlap. Labels wrap to two lines at 390 (Walk of Fame, Locker room, Shoot-around), fits. Note: in rooms at 390 the collapsed jumbotron button visibly overlaps the Sound button (arrived-* captures); likely pre-existing, owner ui-dev to confirm.
- Contact sheets: contact-sheet-1280x800.png, contact-sheet-390x844.png (raw in raw/). Console errors: none in tests.
