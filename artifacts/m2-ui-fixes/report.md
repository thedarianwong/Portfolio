# M2-U check at f9bb6c8: FAIL (Lighthouse a11y 95, not 100)
1. typecheck, test (175/175), lint, build: pass.
2. no-JS e2e (port 4357, dist-e2e-u): 110/110 pass.
3. 390x844 ?mode=simple, 27 built routes: no clipped chips/titles, no horizontal overflow, no console errors. Header 54px (6.4%) on / and /court, 72px (8.5%) elsewhere; target <=25% met. Per-route data: layout.json.
4. First Tab after domcontentloaded lands on .skip-link ("Skip to content") on all 27 routes.
5. Lighthouse a11y (mobile 390x844): /work 95, /projects/data 95, /education 95. Failing audit: target-size on .skip-link (96.9x18), .back-to-court (86.2x18) and room-nav links (/press etc.), all under 24x24 px. See lh-*.json.
Caveat: this branch's main.ts has no mountUi (wiring is on feature/m2-wire), so checks 3-4 ran on prerendered static HTML plus a stub script, not JS-rendered UI. Re-run on the merged result to confirm the early-Tab and bar behaviour with JS.
Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
