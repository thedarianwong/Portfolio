# m2-c-content check (commit 8ded81b + test-runner e2e additions)

Summary: PASS (with notes below)

1. typecheck PASS; vitest 4 files / 66 tests PASS.
2. build PASS; prerender wrote 27 route pages; content.test asserts routes() has 27 and equals routes(EXHIBITS); e2e route count 27 PASS.
3. FR-18 no-js e2e (headless, JS off, desktop + portrait): 110 tests PASS (old content checks + new "markup contract" per route: one h1, Back to court except / and /court, 6 jumbotron links in ROOM_IDS order, hall-controls present, aria-current count = 0 on / and /court, exactly 1 elsewhere per lead decision on deviation 4).
4. FR-14 PASS (order year, h1, role?, org?, one-line, ul.links?, story, see-also?, back links; links all https:// or mailto:). NOTE: ul.links and section.see-also are omitted when empty (pages.ts), the test treats them as optional-but-ordered. Spec text says only role/org are conditional; flag for the lead.
5. FR-15 PASS: every .chip data-status == text, in STATUSES and STATUS_BY_ROOM[room]; rookie-jersey has no chip.
6. Same source PASS for all 27 routes: page().body / .bar equal the prerendered main / header inner HTML. Exact byte match except the single "\n" fillShell adds after the open tag and before the close tag on each (stripped for compare).
7. Code split PASS: dist/index.html entry (index-BonPLR5H.js, 0.38 KB gz) has no marked and no modulepreload; the entry does not import content yet (not wired). Measured separately by bundling createContent(): eager content code 2.74 KB gz (index chunk); marked only in lazy pages chunk (19.8 KB gz); stories chunk 0.6 KB gz plus ~0.15 KB per story chunk.
8. Fixture exhibit / 9. fillShell throws: covered by vitest (pages.test.ts / prerender.test.ts), passing; I did not re-derive them independently.
10. exhibits.ts diff vs 4789902: empty. ROOM_MEANINGS vs PRD headings: left to reviewer (strings are Projects, Work and leadership, Research, Education, Personal interests, Contact).
11. Screenshots (JS off): artifacts/m2-c-content/contact-sheet-desktop.png, contact-sheet-portrait.png, individual files in artifacts/m2-c-content/shots/. Unstyled as expected; content, bar and nav visible.
Console errors: none observed (JS off). Tests edited: tests/e2e/no-js.spec.ts only (additions); no existing assertion changed.

## Round 2 (a452f53)

Summary: PASS
- typecheck PASS; vitest 4 files / 67 tests PASS; build PASS (27 route pages prerendered).
- no-JS e2e (port 4317, HALL_OUT_DIR=dist-e2e): 110 passed, desktop + portrait.
- Code split PASS: entry index-BonPLR5H.js (0.38 KB gz) has no `marked`, no modulepreload.
- Screenshots skipped (no visual changes). No src/ or test edits.
