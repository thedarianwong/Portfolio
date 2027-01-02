# M6-B perf (short form)

Method: the GPU's own per-frame timestamp (WebGPU timestamp query; on WebGL2 the EXT_disjoint_timer query), median of about 3 s of frames, best of 5 interleaved runs of base (db0e996) and this build in the same minutes, court room, headless Chromium on the development Mac, `?gputime=1` (debug and preview builds only). Wall-clock frame time was tried first and dropped: on this machine it is dominated by other load and the quantised WebGPU pacing, and ran 2 to 5 times noisier than the GPU timer. Screens: 1280x800 @1 and 390x844 @1.5 (low phone).

| Backend | Tier | Screen | db0e996 GPU ms | This build GPU ms | Draw calls |
| --- | --- | --- | --- | --- | --- |
| WebGPU | high | 1280x800 @1 | 21.89 | 20.59 | 83 -> 84 |
| WebGPU | medium | 1280x800 @1 | 3.87 | 4.27 | 71 -> 72 |
| WebGPU | low | 1280x800 @1 | 3.58 | 3.99 | 56 -> 57 |
| WebGPU | low | 390x844 @1.5 | 1.88 | 2.09 | 53 -> 54 |
| WebGL 2 (forceWebGL=1) | high | 1280x800 @1 | 5.92 | 5.52 | 83 -> 84 |
| WebGL 2 (forceWebGL=1) | medium | 1280x800 @1 | 2.86 | 2.72 | 71 -> 72 |
| WebGL 2 (forceWebGL=1) | low | 1280x800 @1 | 3.76 | 2.80 | 56 -> 57 |
| WebGL 2 (forceWebGL=1) | low | 390x844 @1.5 | 2.88 | 2.10 | 53 -> 54 |

Reading it: WebGPU high is flat (20.9 vs 20.6 ms, the swept debug scene on this GPU is bound by the bowl's fill, not the grade), medium and low cost about +0.4 ms (+10%), which is the film pass now running on low as well. On WebGL 2, medium and low are the same or cheaper than the base (2.7-2.8 vs 2.9-3.8 ms): the base's low tier drew without a pipeline but with the old per-pixel grade in every material, the new pass is one full-screen draw. The low phone pass (3 depth reads, no motes) against the full pass was measured earlier at the same screen: WebGPU court 4.2 vs 7.1 ms, work 7.8 vs 16.0 (wall clock, noisy); this desktop GPU is too fast to show the true phone-GPU saving.
Draw calls: court low 57 (limit 58), phone 54. Scene chunk +2.2 kB gz over db0e996.
Door canvas: the drafted room cost 27.8 ms/frame at 1280x800 and 29.8 ms at 390x844@3 in the bench; the cached layer costs 2.4 and 1.9 ms.

## scene3: chunk sizes and the first load of a low phone

Sizes (normal build, Vite's gzip figure): scene chunk 269.01 -> 268.06 kB (limit 269, aim 268.5); Shoot Around 5.39 -> 5.58 kB for the whole room: 3.66 kB plus the sign painter's 1.92 kB chunk, and every visit loads both, so it is over the limit of 5 (Darian is asked about it); the picker (0.87 kB) and the audience's sight lines now load in their own chunks, after the first court frame.

Longest task at first load, low tier, 390x844 @3 touch, CPU throttled 4x (Chromium `longtask`, 3 runs each, the same machine and minutes, `/court/?quality=low`):

| Backend | db0e996 | what ships on WebGPU (first-frame compile) | last round: WebGL 2 ships; the WebGPU figure is the dropped sliced-draws trial |
| --- | --- | --- | --- |
| WebGPU | 745 ms (642 to 745; 2 tasks over 100 ms) | 489 ms (429 to 489; 3 to 4 over 100 ms) | 355 to 780 ms (4 to 5 over 100 ms; one 660 to 720 ms task at 1.1 s) |
| WebGL 2 | 875 ms (763 to 875) | 438 ms (367 to 438) | 481 ms (405 to 481) |

The "this build" WebGPU column is the build with sliced draws into the dark; the branch now leaves WebGPU phones on the first-frame compile, as before this round, because slicing did not help: one heavy material (the floor) builds in a single task wherever it is first met. A sliced compile through the scene pass before any frame (what db0e996 did, through the pass) makes WebGPU report the pass's depth and output textures as used twice: a validation error on every load.
