/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M6-B: every room by walk-in, skip, direct link, way back, browser Back and Forward, with frame checks.
// node tests/e2e/m6b-rooms.mjs <base> <desk|phone> <low|medium|high> <gl|wgpu> <outdir> [rooms comma list]
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
const [base, size, tier, mode, out, roomArg] = process.argv.slice(2);
const rooms = (roomArg ?? 'projects,work,research,press,education,personal').split(',');
const phone = size === 'phone';
const vp = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 };
const q = `quality=${tier}${mode === 'gl' ? '&forceWebGL=1' : ''}`;
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const errs = [];
const say = (...a) => console.log(size, tier, mode, ...a);
const tag = `${size}-${tier}-${mode}`;
async function open(path) {
  const ctx = await b.newContext({ viewport: vp, ignoreHTTPSErrors: true, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errs.push(`${path}: ${m.text().slice(0, 160)}`));
  p.on('pageerror', (e) => errs.push(`${path}: PAGEERROR ${e.message}`));
  await p.goto(`${base}${path}${path.includes('?') ? '&' : '?'}${q}`);
  return [p, ctx];
}
const st = (p) => p.evaluate(() => { const s = window.__hall.state(); return s.name + (s.room ? ':' + s.room : ''); });
const path = (p) => new URL(p.url()).pathname;
const goRoom = (p, r) => p.evaluate((room) => document.querySelector(`nav.jumbotron a[data-room="${room}"]`)?.click(), r);
const inRoom = (p, r, ms = 25000) => p.waitForFunction((x) => { const s = window.__hall.state(); return s.name === 'room' && s.room === x; }, r, { timeout: ms }).then(() => true, () => false);
const court = async () => { const [p, c] = await open('/court'); await p.waitForTimeout(6500); return [p, c]; };
const lum = (dir) => execFileSync('sh', ['-c', `cd ${dir} && magick *.jpg -colorspace Gray -format "%[fx:mean]\\n" info:`], { maxBuffer: 1e8 }).toString().trim().split('\n').map(Number);
for (const r of rooms) {
  // 1. Walk-in from the court, with a screencast to catch white or blank frames.
  {
    const [p, c] = await court(); const cdp = await c.newCDPSession(p); const frames = [];
    cdp.on('Page.screencastFrame', (f) => { frames.push([f.metadata.timestamp * 1000, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => undefined); });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 55, maxWidth: 160, maxHeight: 200 });
    const t0 = Date.now(); await goRoom(p, r); const ok = await inRoom(p, r); const tIn = Date.now() - t0;
    await p.waitForTimeout(2500); await cdp.send('Page.stopScreencast');
    const d = `${out}/frames-${tag}-${r}`; mkdirSync(d, { recursive: true });
    frames.forEach(([, data], i) => writeFileSync(`${d}/${String(i).padStart(4, '0')}.jpg`, Buffer.from(data, 'base64')));
    const L = lum(d); const white = L.filter((x) => x > 0.93).length;
    const tail = L.slice(-Math.max(5, Math.round(L.length * 0.2)));
    const blankTail = tail.filter((x) => x < 0.03).length;
    await p.screenshot({ path: `${out}/${tag}-${r}-end.png` });
    say(r, 'WALK-IN', ok ? 'room' : 'NOT IN ROOM', `${tIn} ms`, `url ${path(p)}`, `frames ${L.length}`, `white ${white}`, `blank in last frames ${blankTail}/${tail.length}`, `minLum ${Math.min(...L).toFixed(3)} maxLum ${Math.max(...L).toFixed(3)}`);
    // 4. Way back: the Back to court link, then browser Back and Forward.
    await p.evaluate(() => [...document.querySelectorAll('a')].find((a) => /back to court/i.test(a.textContent) && a.getBoundingClientRect().width > 2)?.click()); await p.waitForTimeout(1500);
    const afterBack = `${await st(p)} ${path(p)}`;
    await p.goBack(); await p.waitForTimeout(1500); const br = `${await st(p)} ${path(p)}`;
    await p.goForward(); await p.waitForTimeout(1500); const fw = `${await st(p)} ${path(p)}`;
    say(r, 'BACK', `court link -> ${afterBack}; browser Back -> ${br}; Forward -> ${fw}`);
    await c.close();
  }
  // 2. Skip: input during the walk-in lands in the room at once.
  for (const t of [1500, 5000]) {
    const [p, c] = await court(); await goRoom(p, r); await p.waitForTimeout(t);
    const s0 = await st(p); await p.keyboard.press('Space'); const a = Date.now(); const ok = await inRoom(p, r, 4000);
    say(r, `SKIP at ${t}`, `${s0} -> ${ok ? 'room' : await st(p)} in ${Date.now() - a} ms`, `url ${path(p)}`);
    await c.close();
  }
  // 3. Direct link: no shot, no walk-in.
  {
    const [p, c] = await open(`/${r}`); const ok = await inRoom(p, r, 25000); await p.waitForTimeout(2500);
    await p.screenshot({ path: `${out}/${tag}-${r}-direct.png` });
    say(r, 'DIRECT', ok ? 'room' : `NOT IN ROOM (${await st(p)})`, `canvas ${await p.evaluate(() => !!document.querySelector('canvas'))}`);
    await c.close();
  }
}
say('CONSOLE ERRORS', errs.length, errs.slice(0, 5));
await b.close();
