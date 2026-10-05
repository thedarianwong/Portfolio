import { chromium } from '@playwright/test';
import fs from 'node:fs';

const OUT = process.env.OUT_DIR ?? '.hero-shots/objects';
fs.mkdirSync(OUT, { recursive: true });
const BASE = 'http://localhost:3001/hero';

const browser = await chromium.launch();
const problems = [];

for (const obj of ['1', '2', '3']) {
  for (const vp of [{ n: 'desktop', w: 1440, h: 900 }, { n: 'mobile', w: 390, h: 844 }]) {
    const page = await browser.newPage({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1 });
    const logs = [];
    page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
    page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));

    await page.goto(`${BASE}?obj=${obj}`, { waitUntil: 'domcontentloaded' });
    // Wait for the object's render hook, which only exists once the shader
    // compiled and linked.
    const ready = await page
      .waitForFunction(() => typeof window.__heroObjectRender === 'function', { timeout: 8000 })
      .then(() => true)
      .catch(() => false);
    if (!ready) problems.push(`obj=${obj} ${vp.n}: __heroObjectRender never appeared`);

    // Let a few frames land so the march has settled.
    await page.waitForTimeout(700);

    // Does the WebGL layer actually contain lit pixels? Read it back inside
    // the same frame as a draw, which is the only way without
    // preserveDrawingBuffer.
    const coverage = await page.evaluate(() => {
      // The object's layer is the only canvas whose backing store is scaled
      // below the viewport, which identifies it without relying on a
      // Tailwind arbitrary-value class name.
      const all = [...document.querySelectorAll('canvas')];
      const cv = all.find((c) => c.width > 0 && c.width < window.innerWidth) ?? all[all.length - 1];
      if (!cv) return { err: 'no canvas' };
      const gl = cv.getContext('webgl2') ?? cv.getContext('webgl');
      if (!gl) return { err: 'no gl context' };
      window.__heroObjectRender?.(1.7);
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      const px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let lit = 0, maxA = 0;
      for (let i = 3; i < px.length; i += 4) {
        if (px[i] > 8) lit++;
        if (px[i] > maxA) maxA = px[i];
      }
      return { w, h, pctLit: +((lit / (w * h)) * 100).toFixed(2), maxA };
    });

    await page.screenshot({ path: `${OUT}/obj${obj}-${vp.n}-act0.png` });

    // Scroll to act 2 to confirm the object yields instead of fighting content.
    if (vp.n === 'desktop') {
      await page.evaluate(() => {
        const max = document.body.scrollHeight - window.innerHeight;
        window.scrollTo({ top: (2 / 6) * max, behavior: 'instant' });
      });
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${OUT}/obj${obj}-${vp.n}-act2.png` });
    }

    const bad = logs.filter((l) => /\[error\]|\[pageerror\]|hero\/gl/.test(l));
    console.log(`obj=${obj} ${vp.n}  coverage=${JSON.stringify(coverage)}  console=${bad.length ? bad.join(' | ') : 'clean'}`);
    if (bad.length) problems.push(`obj=${obj} ${vp.n}: ${bad.join(' | ')}`);
    if (coverage.pctLit !== undefined && coverage.pctLit < 0.4) {
      problems.push(`obj=${obj} ${vp.n}: only ${coverage.pctLit}% of the layer is lit -- object likely not rendering`);
    }
    await page.close();
  }
}

await browser.close();
console.log('\n' + (problems.length ? 'PROBLEMS:\n' + problems.map((p) => ' - ' + p).join('\n') : 'no problems detected'));
