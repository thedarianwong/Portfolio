# M5-B1 The Retirement: acceptance report (refreshed for f1bfffe)
**Refresh, f1bfffe:** the browser checks below were run on c0a004f and not rerun on f1bfffe. On f1bfffe the lead measured unit 1518 of 1518, lint, types, build; wire2-intro + court-nav 113 of 114 (the one failure was a stale phone check, now fixed and passing); I ran wire2-round2, 26 of 26 pass. Sheets replaced with the lead's 8-frame real runs (8.50 s on both sizes, last frame about 8.4 s, just before the end); I looked at both.
Same builds and setup as artifacts/m5-c/report.md (c0a004f). Desktop on high, phone on low. Script: tests/e2e/m5b1-checks.mjs and m5-extra.mjs. Summary: PASS on what was run; open items listed.

- 1 labels and times: the walk-in takes 8.5 s from walkIn to room (about 10 s from the jersey tap to the links). Unit tests passed (lead). Per label times by eye: not checked.
- 2 hoop view: three jerseys, SFU in the middle, letters readable; sheets sheet-1280x800.jpg and sheet-390x844.jpg looked at. pass.
- 3 SFU never vanishes: not checked (unit only). In the sheet SFU is in place at hoop, retired and (phone) rise; desktop rise shows SFU out of frame.
- 4 ways in: link and button, menu, jersey tap all walk in and reach room:education, both sizes. pass.
- 4 skip in two beats (2 s and 5 s, timed from walkIn): lands on room:education in 8 to 46 ms, URL /education, both sizes. pass.
- 4 browser back mid-moment: lands on /court and stays. pass both sizes.
- 4 back to court: court, URL /court. pass. Back view and light by eye: not checked.
- 4 reduced motion ?mode=motion: room in 2.4 s. pass both sizes. Motion off and on: not checked.
- 5 direct links /education and /education/simon-fraser-university: no moment, room and exhibit states, h1 "Simon Fraser University". pass both sizes. Same light and fog as end by eye: not checked. Correction of an earlier note: the old sheet's last frame was the court because seek('end') jumps to the court state; the new sheets are real runs and end on the jersey end view.
- 7 three links after the walk-in: "CHMS 16, Chung Hwa Middle School", "SFU 26, Simon Fraser University, BSc Math and Computing Science", "MD 18, Maktab Duli", 191x204 / 189x213 / 191x204 on desktop and 104x113 / 104x118 / 104x113 on phone, all over 44 px. pass. Keyboard and tap opening each page: not checked one by one.
- 7 simple mode /education: no canvas, h1 The Retirement, lists Simon Fraser University, Maktab Duli, Chung Hwa Middle School. pass. Removed names in the build: not checked by me.
- Rotation on /education keeps the room and the three links. pass.
- 8 contact sheets: 8 frames of a real run on each size, from the hoop view through the lift to the end view with the three jerseys and the jumbotron below; old sheets' last frame wrongly showed the court and is replaced. Back is not on the sheets.
- 8 forceWebGL=1 for the Retirement and hitch when the spot first lights: not checked. Console errors: none in all runs on this room.
- axe /education: motion mode one moderate best-practice region on the h1; simple one on the skip link; no A or AA violations.
- 9 Darian on the phone: not ours.

## Accepted by the lead (not checked)
Chunk sizes, no Lighthouse or real-phone frame rates until M6, sound not checked by ear.
