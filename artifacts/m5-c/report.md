# M5-C round court: acceptance report (refreshed for f1bfffe)
**Refresh, f1bfffe (headless, preview port 4412 on dist-pr2-1228).** Lead measured: unit 1518 of 1518, lint, types, build pass; wire2-intro + court-nav, both sizes, 113 of 114 pass. I fixed the one failure (stale phone check in wire2-intro 'court nav is hidden at dark...': now checks the Rooms button and all links at every stage, and on phone taps Rooms and requires all 6 links) and ran it on both sizes: 2 of 2 pass. I ran all of wire2-round2 on both sizes: 26 of 26 pass. 'Fully lit' portrait 0.681% and 0.445% (limit 1%), desktop 0.721% and 0.433%. Lead measured: flash phone low 0 bad of 539. On feature/m5-c (shared test files staged): unit 1451 of 1451, lint, types, build pass (lead). Everything below this paragraph was run on c0a004f or a973762 and was NOT rerun on f1bfffe, except where stated.
Run on feature/m5-b-rafters c0a004f (dist-e2e debug build, preview port 4411) and on feature/m5-c a973762 (port 4412). Headless chromium, --enable-unsafe-webgpu. Summary: PASS on f1bfffe for the spec checks; the late-models dip check stays inconclusive (not rerun).

## Gates (lead ran lint, typecheck, unit 1505, build on the commits; not rerun by me)
- Playwright specs court-nav, wire-routes, wire2-round2 after updating to the approved court: 48 of 50 pass first run.
- Was FAIL on c0a004f (twice), PASS on f1bfffe: wire2-round2 "skip mid-reveal matches the /court deep link" and "seek(end) after a held beat matches the deep link", portrait only. Diff 1.7% and 1.4% against a 1% limit on c0a004f. Threshold not weakened. CORRECTION: it was not the moving audience. Coded stand-in shapes came back under the models on a phone's direct link; fixed in 25de4de and a30f7ac. On f1bfffe the same two checks pass (0.681% and 0.445%).

## Checks (desk = 1280x800, phone = 390x844)
- 1/4/9 five stops both ways, wrap, three quick turns keep direction: pass both sizes (m5c-flow, Facing Locker, Film, Press, Walk of Fame, hoop; left reads Walk of Fame).
- 2/3 first view and each tunnel stop: contact sheets stops-1280x800.jpg and stops-390x844.jpg, looked at: jerseys, jumbotron, hoop, ball, both crowd tiers, whole labels; no flat figure rows.
- 5 reveal: m5c-flow captures every beat; looked at the sheet tunnels-close.jpg only for walk-ins. Reveal beats not viewed by eye.
- 7 walk-in from its own stop into Walk of Fame, Locker, Film Study: pass, walkIn then room in 8.7 to 8.9 s, both sizes. Mid-turn tap to the Locker room: pass. Press and Shoot Around: not finished, not checked.
- 7 back lands facing the tunnel left: pass for all three, both sizes.
- 8 input: drag and arrows turn, arrows never travel (court-nav specs pass). Edge swipe, Tab rule: not checked.
- Mini map: arrow 0 at hoop, 25.8 Locker, 148.9 Film, -25.8 Walk of Fame, aria-hidden, hidden in simple mode: pass, both sizes. Mid-turn within 2 degrees: not checked.
- 9 rotation on the court keeps the faced stop: pass.
- Reduced motion ?mode=motion: turn cuts at once, walk-in to the Locker room 2.4 s: pass both sizes.
- 12 simple mode /court: no canvas, 6 links, h1: pass. Phone Rooms menu and desktop row, 44 px, no overlap: pass (court-nav spec).
- axe /court and /education, motion and simple, both sizes: no WCAG A/AA violations found with the wcag2a, wcag2aa and best-practice tags used; one moderate best-practice "region" on the h1 (motion) and on the skip link (/education simple). The lead decides if that matters.
- 8 flash check, phone, real intro: low 0 of 540 bad, medium 0 of 538, high 0 of 537, low forceWebGL 0 of 537. pass. PR 1 build (a973762) low: 0 of 539.
- 11 forceWebGL=1 flow run, WebGPU flow runs, PR 1 flow run: complete, no console errors.
- Crowd sway, 13 s still on low phone: 779 frames, largest frame-to-frame change 2.5 times the median, not at 5.7 s multiples. pass.
- Late models, 11 files 1 s apart, ArrowRight at 6.4 s: dips seen at 6.27 s, 7.55 s (twice with the same numbers on a second run) besides the first load. 11 files requested. Files keep arriving to about 12 s with no dip after 7.9 s; I could not tell whether the 7.55 s dip is the postponed one. Inconclusive.
- Draw calls and triangles per tier: not available from the page (no stats hook); covered only by unit tests. Not checked.
- Contact sheet on a real phone (check 13): Darian.

## Accepted by the lead (not checked)
3D chunk up to 268 KB and models chunk up to 27 KB gzip, high tier on a phone-shaped window at its call limit, no Lighthouse or real-phone frame rates until M6, sound not checked by ear.
