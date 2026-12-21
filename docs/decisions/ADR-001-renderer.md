# ADR-001: Renderer — WebGPURenderer + TSL with WebGL2 fallback

**Date:** 2026-12-20   **Status:** Proposed (Darian accepts at the M1 gate)

## Context
CLAUDE.md defaults to WebGPURenderer + TSL with a WebGL 2 fallback, unless this ADR says otherwise.
M1-4 (`docs/specs/m1-4-renderer-spike.md`) built the same test scene twice: lane A with
WebGPURenderer + TSL, lane B with WebGLRenderer + EffectComposer. We measured both to settle PRD
Open question 4 before M2 builds the court.

Decision rule from the spec: keep WebGPURenderer + TSL unless, on the phone, lane A (or its
forced-WebGL path) misses a steady 30 fps while lane B holds it, or lane A's 3D chunk is so much
larger that the court loads noticeably later.

## Measurements
Desktop: headless Chromium (`--enable-unsafe-webgpu`), 1280x800, from `artifacts/m1-4/report.md`.
Fps is capped at 60 by vsync, so it does not separate the lanes.

| Desktop | A WebGPU | A ?forceWebGL=1 | B WebGL |
| --- | --- | --- | --- |
| gz JS (single chunk) | 249.5 KB | 249.5 KB | 165.2 KB |
| backend | WebGPU | WebGL2 | WebGL2 |
| median / p5 fps | 59.9 / 55.6 | 59.9 / 56.5 | 59.9 / 53.2 |
| first frame, median of 3 fresh contexts | 73 ms | 77 ms | 118 ms |
| first frame, very first load | 368 ms | 128 ms | 1556 ms |
| console errors / warnings | 0 / 0 | 0 / 0 | 0 / 0 |

Phone: iPhone (model to confirm), Safari, measured by Darian on 2026-12-20 from each lane's local
HTTPS LAN preview.

| Phone | A WebGPU | A ?forceWebGL=1 | B WebGL |
| --- | --- | --- | --- |
| backend | WebGPU | WebGL2 | WebGL2 |
| median / p5 fps | 58.8 / 58.8 | 58.8 / 58.8 | 58.8 / 55.6 |
| first frame | 240 ms | 161 ms | 1186 ms |

## Options
| Option | Measured | Pros | Cons |
| --- | --- | --- | --- |
| A: WebGPURenderer + TSL, auto WebGL2 fallback | 249.5 KB gz; phone p5 58.8 fps on both backends; first frame 240 / 161 ms phone | CLAUDE.md default; faster first frame on phone and desktop; one codebase covers WebGPU and WebGL2 | 84 KB gz larger chunk; WebGPU needs a secure context |
| B: WebGLRenderer + EffectComposer | 165.2 KB gz; phone p5 55.6 fps; first frame 1186 ms phone | Smaller chunk; mature addons | Slowest first frame on phone and desktop; no WebGPU path |

## Decision
Keep WebGPURenderer + TSL with the automatic WebGL2 fallback: all three paths hold well above a
steady 30 fps on the phone, and lane A reaches first frame faster on both phone and desktop, so the
decision rule does not trigger a switch.

## Consequences
- **Chunk size.** A's chunk is 249.5 KB gz, 84 KB more than B's 165.2 KB. The 200 KB budget in
  CLAUDE.md covers JS before the shot is playable. Three.js loads in the background while the
  visitor aims, so the 3D chunk must be code-split away from the front door. M2 must enforce this
  split and measure the front-door JS against the 200 KB budget.
- **Bloom.** B's UnrealBloomPass looks stronger, and B tone-maps in OutputPass after bloom. Bloom
  values are tuned in look rounds on the TSL pipeline (RenderPipeline + TSL bloom). Do not port
  B's numbers directly.
- **Spike branches.** `feature/m1-4-spike-webgpu` and `feature/m1-4-spike-webgl` close unmerged.
  Lane A's setup is ported in M2.
- **HTTPS.** WebGPU on iOS Safari needs a secure context, so the local HTTPS preview stays.
- **Revisit.** Today's phone numbers come from one device. perf-auditor rechecks on a mid-range
  Android phone in M6. Revisit this ADR if a mid-range phone misses a steady 30 fps on lane A's
  path, or if the code-split front door cannot stay within 200 KB gz.
