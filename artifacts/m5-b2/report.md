# M5-B2 Press Conference and Shoot Around: acceptance report
FINAL RECHECK (49b4431 + test-config commit, debug build dist-m5d-final; docs-only commits after it). The first-run text below was on e03009a / dist-m5d-full; the FAIL below is now FIXED, see 'Recheck'. Preview port 4426, headless chromium, --enable-unsafe-webgpu, under caffeinate. Machine load was 25 to 80 during the first runs (other agents); timeouts seen then were rerun at lower load. Desktop on high, phone 390x844 on low, forceWebGL=1 on desktop low.
Summary: PASS for both rooms on everything run, with one FAIL: the phone direct link /personal.

## Recheck on the final build
- FIXED: phone direct link /personal now has 7 of 7 sign links, each 109x130 at 390x844 low, 82x99 at 320x640 low, 57x69 at 844x390 landscape, 118x141 at 1280x800 high; none under 44 px except none (all >= 57x69), none outside the window; a tap on the third opens Volleyball. 0 console errors.
- /personal direct, then Back to court: models in, same as plain /court: 63 calls and 60,257 triangles on both (390x844 low); 93 calls and 123,327 triangles on both (1280x800 high).
- Three interests opened and closed (Basketball, Badminton, Volleyball) at 1280x800 high and 390x844 low: each opens at /personal/<id>, Escape returns to /personal in room:personal. Pass.
- Whole e2e suite, both sizes: first 348-test part 306 passed, 40 skipped, 2 failed (the new FR-16 test, fixed and rerun: 20 of 20 pass); second part 138 passed, 3 skipped, 1 failed (wire2-hardware, see M5-D report). Not rerun in full after the wire-modes fix: only wire-modes.
- Sheets retaken on the final build (new jerseys, bar): all four files; looked at shoot-390x844 and press-1280x800 again (jerseys have even bands and centred letters, bar fits).
- Unit 1914 of 1914, lint and types pass (run by me).
- The Shoot Around phone direct-link FAIL listed below is the earlier finding.

## FAIL (earlier run, e03009a; fixed, see above)
- Shoot Around, phone (390x844, low), direct link /personal: only 4 of 7 sign links exist (Basketball, Photography, Stock Market, Shows & Anime), and they sit in the wrong places (Basketball at x 0, y 417 while its sign is at x 19, y 575; Stock Market at x 306, partly off screen). Badminton, Volleyball, Building Projects have no link over them. The 7 signs are drawn correctly (screenshot looked at). Seen 3 times (14 s wait too). The same page after the walk-in has all 7 links, 109x130 each. Desktop deep link has all 7 (118x141). Likely the label placement ran before the end view settled on a phone direct link.

## Checks
- Ways in, both rooms, both sizes, forceWebGL: menu, tunnel tap (Press, two looks left then the middle), ball tap (Shoot Around, hoop view) and direct link all work. Pass.
- Labels: Press turn,pull,tunnel,hold,stairs,flash,sit,question,end; Shoot Around alone,dribble,stepback,release,flight,swish,end. Match the spec. Every label seeks without error.
- Times from the walkIn state to the room: Press 8.57 s desk, 8.65 s phone, 8.96 s desk WebGL; Shoot Around 8.65, 8.50, 8.58 s (all under 9 s). Real runs for the sheets: Press 8.51 and 8.59 s, Shoot Around 8.49 s on both sizes.
- Skip at 2 s and 5.5 s (timed from walkIn): lands on the room in 6 to 40 ms, URL /press or /personal, both sizes. Pass.
- Back to court after a skip: court, /court. Browser back mid-moment: lands on the court and stays. Pass.
- Reduced motion: room in 2.4 s, both rooms, both sizes. Pass. Flashes under reduced motion not measured.
- Simple mode: no canvas, same content and URL. Press lists "How can people reach you?" with the three links; Shoot Around lists the seven interests with "[PLACEHOLDER]" one-lines. Pass (the placeholders are visible on the live pages).
- Rotation in the room (phone to landscape and back): stays in the room. Pass.
- Links, href only, nothing opened: Press: Email me -> mailto:thedarianwong@gmail.com, LinkedIn -> https://www.linkedin.com/in/thedarianwong, GitHub -> https://github.com/thedarianwong, each 370x48 desk and 274x48 phone, new-tab wording on the two https ones. Shoot Around: /personal/<id> for the seven interests. No other contact link or address on the page. Pass.
- Console errors: 0 in every run (5 runs of each room, both sizes, WebGPU and WebGL).
- Sheets (real runs, frame nearest each label's time): artifacts/m5-b2/press-1280x800.jpg, press-390x844.jpg, shoot-1280x800.jpg, shoot-390x844.jpg. Looked at all four: wall, flashes-time frames, table and asking reporter at both sizes; seven icons and names, arc and rim in frame at end. In the phone `tunnel` frame the sign is wider than the screen (mid-move). `hold` is black (the swap). One ball at a time in the frames.

## Not checked
- At most three flashes in any second (counted); sound; the flashes' area. One ball at any time, arc through the rim: seen only in frames.
- Every sign readable and not overlapping on a 320 px window; tap targets 44 px for the Shoot Around signs (sizes 84x99 to 118x141 measured on the direct link, 109x130 after the walk-in; all over 44).
- Recorded walk-ins of other rooms unchanged (unit tests: 1900 of 1900 pass, run by me).
- Darian on the phone (check 7). Draw calls and triangles; Lighthouse; real-phone frame rates.
