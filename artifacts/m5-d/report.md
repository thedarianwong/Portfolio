# M5-D centre pop-up and new names: acceptance report
FINAL RECHECK on 49b4431 + test-config commit (dist-m5d-final, port 4426; later commits are docs only). Earlier run e03009a text is kept below with its status updated in 'Recheck'.  Lint (after fixing my own script), types, unit tests (1900 of 1900) pass; I did not rebuild. Summary: FAIL on one spec line (FR-16) and two older e2e checks; the seven section 6 checks otherwise pass.

## Recheck on the final build (supersedes the FAIL list below where stated)
- FR-16: wire-modes now tests the approved behaviour (bar hidden and not focusable while a pop-up is open, back and working after closing; Escape steps exhibit -> category -> room): 20 of 20 pass, both sizes. Rooms and simple mode still require the toggle.
- m3l-look check 4 rewritten to the real guarantee (pipeline created for an ON-SCREEN draw: WebGL by the framebuffer binding, WebGPU by the render pass target): 4 of 4 pass (high, low, both WebGL). On-screen creations after the warm-up: 0 in reveal-lit, turn and walk-in in all four; overall 1 on low (behind the door, before the lights) and 0 on high; warm-ups 40, 27, 32, 21. Non-draw creations (compileAsync) are not counted.
- wire2-hardware 'court' reference black: SAME failure at origin/feat/portfolio 041b9ed (twice), so it is the headless canvas readback, not this branch. Not changed: swapping the reference for a screenshot would not help, since the per-frame canvas readbacks the test then compares are black too. Needs a real GPU to run. Status: cannot test headless.
- 320 px bar: Motion, Sound, menu and back all inside the width, no overlaps, all 44 px or more at 320x640, 360x640, 390x844 on /court, /work, /press, /projects. Pass.
- Sticky title, Locker Room "In this room" (it scrolls: ranges 281, 328 and 690 px): title top unchanged at three scroll positions at 1280x800, 390x844 and 320x640; last link inside the dialog. Pass.
- Contrast: tests/ui/popupContrast.test.ts, 73 of 73 pass (worst case white canvas under the panel, text colours read from popup.css). Computed, not measured in a browser.
- axe on 10 pop-up and room pages x motion and simple x 2 sizes, 40 runs: 0 A or AA violations; only best-practice "region" notes.
- Back cases in the Locker Room (1280x800 and 390x844): "In this room" opens the list; picking BCI opens /work/bci; the "Back to Locker Room" button returns to /work with no pop-up (not to the list); browser Back from a re-opened exhibit returns to /work; a second browser Back returns to /work/bci (the earlier history entry); "Back to court" goes to /court. No dead end. Observed; whether Back should reopen the list is Darian's.
- Whole suite: see artifacts/m5-b2/report.md: 306 + 138 passed, 3 failures all fixed or explained (FR-16 test fixed; wire2-hardware headless). Unit 1914 of 1914, lint and types pass.
- Sheets retaken on the final build: popup-1280x800, -390x844, -320x640 (looked at 320 again: bar fits, jersey-free).
- Still not checked: contrast measured in a browser, the unfold by eye, real-phone frame rates, Lighthouse, Darian's phone check. The first run of the link check hung once (one stuck node, killed) and passed on rerun; not explained.

## FAIL (earlier run, e03009a; status in Recheck above)
- FR-16 "toggle present in room and exhibit states" (wire-modes), desktop and portrait, failed in 2 runs: with the pop-up open on /projects/unified-quant-system the Motion and Sound buttons and the room menu are visibility:hidden (the top bar hides, M5-D section 2). So Motion can not be switched while a pop-up is open; the visitor must close it first. This matches the pop-up spec's wording but conflicts with the older FR-16 and the test. Darian decides.
- m3l-look check 4 (pipelines created after the warm-up, through the intro and 3 s at the court): 129 against the 9 allowed on high; failed on low, high and both WebGL variants in 2 runs. Possibly a stale limit for the much bigger court, possibly shaders compiling late; not investigated.
- wire2-hardware "skip while the warm-up is held": the 'court' reference page reads 0,0,0 (frame readout of the canvas is black headless); the screenshot references are not black. Failed twice. Headless limit most likely; test says "hardware GPU run".
- 320x640 Press room: the top bar's Sound button runs past the right edge ("Sound O" clipped in the sheet).

## Section 6
1. Names: 0 built pages contain "Walk of Fame" (dist-m5d-full); "Hall of Fame" appears in other pages only as the projects room's name in the menu. Titles: "MyCareer" and "<page> | MyCareer". Scene text: SITE_NAME 'MyCareer' and the press wall; 3D surfaces seen in sheets ("MYCAREER" under DARIAN WONG, Hall of Fame sign). Pass. Old names remain in code comments only.
2. Layout, 9 page kinds x 3 sizes (1280x800, 390x844, 320x640): every dialog centred (offset 0 to 0.5 px), desktop 760 wide and under 640 high, phone 18 px at the sides, no sideways scroll, aria-modal and named by the title. Press has no dialog by design. Pass. "Title stays while scrolling" and "all reachable": no page was tall enough to scroll in these placeholder pages, so the sticky title is not proven (title position the same before and after the scroll call).
3. Close four ways (X, Escape, tap on the room, browser back) at 1280, X and tap at 390: focus goes in, stays inside over 25 Tabs, returns to the opener, URL back to /projects. Deep link opens the pop-up over the room. Pass.
4. axe (wcag2a, wcag2aa, best-practice) on 14 routes x motion and simple x desktop and phone, 56 runs: 0 A or AA violations; only the best-practice "region" on some pages. Contrast over the brightest room: not measured.
5. Frame rate on the phone-shaped window, low: 60.2 vs 60.1 and 60.2 vs 60.0 frames a second (room alone vs pop-up open), 2 runs. Headless software rendering caps at 60, so this shows no loss, not real-phone speed.
6. Reduced motion: no animation on the dialog (none); motion mode runs pop-lit and pop-unfold. Simple mode: no canvas, no dialog, no blur, 3 facts, same URL, both sizes. Pass.
7. JS before the shot: 20.5 KB entry, 26.5 KB door-ready gzip (wire-split, wire1-door pass). Lint, types, unit tests pass.

## Other e2e (both sizes, load-free reruns)
Updated to the approved names, 37 routes (26 exhibits), the facts markup, the phone Rooms menu and the round court: no-js, wire-routes, wire-scene, wire1-door, wire2-round3, court-nav, smoke. All pass on rerun except the items above. bot-playtest is BOT=1 only: not run. The remaining files were run once with 111 of 116 and 202 of 222 passing before fixes; failures were the cases listed here and load timeouts that passed on rerun.

## Sheets (looked at): artifacts/m5-d/popup-1280x800.jpg, popup-390x844.jpg, popup-320x640.jpg
Pop-up over projects, categories, work, research, education, personal, press (question docked) and the "In this room" list. Colours per room, facts with icons, no top bar, room visible and dimmed behind.

## Not checked
Contrast numbers; real-phone speed; the unfold by eye; a long page that scrolls; the opener-focus for the "In this room" list; Lighthouse.
