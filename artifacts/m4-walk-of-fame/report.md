# M4 Walk of Fame: check report (2026-12-26)

Written by the lead at e3925de. Light checks, as Darian decided: no full e2e run at this gate; it runs in M6. Browser checks used headless Chromium on a Mac with hardware graphics.

| Check | Result |
| --- | --- |
| Lint, typecheck, build | pass |
| Unit tests | 759 passed |
| Walk-in length | 8.8 s (limit 9) |
| Black in the walk-in | 0.32 s on a first visit, also at 4x CPU slowdown (measured by scene-dev) |
| Freeze after an early tap, WebGPU, 4x CPU | longest frame 65 ms; it was 815 to 898 ms (WebGL) before the fix |
| Early tap on WebGL, 4x CPU, 0.3 s after the canvas appears | 156 ms (measured by scene-dev) |
| Routes replayed by script | full run, skip, tap held while skipping, back button, browser back early and late, fast room change, deep link and back, Motion off and on mid-walk |
| Frames, vault, close, focus | pass at 1280x800, 390x844 and 1024x600, on WebGPU and WebGL |
| Console errors | none, except the known favicon 404 |
| Lighthouse accessibility, simple mode | 100 on /projects, /projects/data, /projects/unified-quant-system, /work, /court |

## Sizes (gzip -9, bytes)
| File | Before M4 | Now | Limit |
| --- | --- | --- | --- |
| Main 3D | 241,406 | 244,044 (+2.6 KB) | +2 KB: **over by about 0.6 KB** |
| Walk of Fame room | none | 6,672 | 10 KB |
| Camera paths | 30,470 | 33,859 (+3.3 KB) | +4 KB |
| Entry JS | 14,185 | 15,606 (+1.4 KB) | +2.5 KB |
| Walk-in sound, frame labels | none | 2,905 and 2,201, loaded when needed | no limit set |
| Font | none | 40,812 | 40,960 |

Draw calls in the hall, measured by scene-dev before the last fixes: low 39 of 40, medium 43 of 55, high 55 of 70.

## Not done
- Full e2e run. `tests/e2e/court-nav.spec.ts:66-75` still expects the old desktop buttons and will fail.
- Browser tests in the repo for the walk-in, skip, back, vault and labels. The routes above were replayed with throwaway scripts.
- Frame rates on a real phone. Darian reports it is smooth on theirs.
- Accessibility scores in motion mode.
- The sound was never checked by ear in testing; Darian has a clip and the preview.

The focus ring on the first frame in the sheets comes from the script; mouse and touch visitors don't see it. `hold` and `hit` are black in the sheets because the light starts on `hit`.
