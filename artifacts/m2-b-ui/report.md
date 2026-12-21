# m2-b-ui check (commit c4e6d48, headless)
Summary: PASS (with notes N1 to N4)

1. typecheck pass. test 8 files, 97/97 pass. build pass (dist-e2e-b, 27 pages prerendered).
2. FR-6/7: router.test round-trips all 27 routes, nulls for bad paths, never walkIn/frontDoor off /. PASS
3. FR-8: dom.test popstate: no walk-in, no pushState. PASS
4. FR-12: machine.test "plays once per room per page load". PASS
5. FR-9: PASS with N1. Real Tab order in harness /work motion: skip-link > Back to court > Hall menu > Motion toggle > In this room > content.
6. FR-13/14: body-unchanged, h1 focus, Escape/CLOSE asserted. PASS with N2 (selectable).
7. FR-15: chips.test asserts CHIP_GROUP keys == STATUSES, hall.css selector per status (all 11 present, grouped), no status string in other src/ui .ts (my grep agrees). PASS
8. FR-16: toggle in both modes, hides stage, mode:changed, leaves frontDoor/walkIn. PASS
9. FR-17: mode.test covers all orders. PASS
10. FR-19: fallbackToSimple shows role=status note, mode simple. PASS (also seen visually).
11. FR-25: bus.test + machine.test once-per-entry payloads. PASS
12. Imports: my grep finds only src/ui/harness.ts importing ../../tests/ui/fixtures (dev-only, not a build input; test excludes it). Everything else imports only types/state/ui. PASS with N3.
13. Visual: all shots done at 1280x800 and 390x844. PASS with N4.

Notes
- N1: the tab-order test runs only in simple mode, so the motion-mode order (jumbotron button, "In this room") is not asserted. I checked it by hand in the harness and it is correct. "Every state" is covered as every route, not every machine state.
- N2: the selectable-text assertion uses happy-dom getComputedStyle().userSelect. hall.css has no user-select rule, so it passes trivially (weak but true).
- N3: harness imports tests/ fixtures; the spec allows this.
- N4: at 390 wide, the "Back to court" button overlaps the collapsed jumbotron button (visible in category, exhibit and room shots). Layout bug to fix. The harness has no FR-19 trigger; I captured it by patching the served harness in the browser, with no src edits.

Sizes: entry chunk on this branch is still the M1 stub (0.38 KB gz); src/state+src/ui is not bundled until the wiring lands, so the 200 KB gz check was not applicable and not measured. No room assets in this task.
Console errors: none (all harness pages, both viewports).
Sheets: artifacts/m2-b-ui/contact-desktop.png, contact-mobile.png (plus individual PNGs).

## Round 2 (commit f979185, headless)
Summary: PASS (N4 resolved)

- typecheck pass. test 8 files, 98/98 pass.
- Check 13 re-captured at 1280x800 and 390x844 (all states); contact-desktop.png and contact-mobile.png regenerated.
- N4 fixed: measured bounding boxes of "Back to court" vs collapsed jumbotron button in room (/work), category (/projects/data) and exhibit (/projects/munch) states at both viewports: no overlap. At 390 the jumbotron sits on its own row below Back to court / Motion toggle.
- FR-19 captured via `?fail=1` with no patching: role=status note "3D is not available on this device..." shown, simple mode (fr19-note-d.png, fr19-note-m.png).
- Console errors: none. Dev server on port 5183 (it served https, headless Chromium).

## Round 3 (commit 67b5a37, headless Chromium, port 5183)
Summary: PASS

- typecheck pass. test 8 files, 101/101 pass.
- Keyboard, motion mode: from /court and from /work, Tab to the jumbotron button, Enter to expand, Tab to the first non-current room link (Projects), Enter. document.activeElement is the "Hall menu" button (not body), visible and connected. aria-current moved to Walk of Fame, the button label updated, Back to court shown, all in place (URL became /projects).
- Skip link: .skip-link hidden and .skip-court hidden in motion court and room states. In simple mode the first Tab stop is "Skip to content" (visible).
- Re-captured exhibit panel and category gallery (real plaque markup) at 1280x800 and 390x844: the year sits inline with the status chip, small, not on its own large line (see exhibit-panel-m.png). Back to court vs jumbotron: clear in all states. Contact sheets regenerated: contact-desktop.png, contact-mobile.png.
- Console errors: none.
