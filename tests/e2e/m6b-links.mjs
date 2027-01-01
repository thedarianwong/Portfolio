/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M6-B: doors, every exhibit link in every room (opens its pop-up, closes back to the right place), link boxes drawn on the
// captures, toggles, menu, map, look arrows, Escape and keyboard only.  node tests/e2e/m6b-links.mjs <base> <desk|phone> <outdir> [parts]
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
const [base, size, out, partArg = 'doors,links,controls,keys'] = process.argv.slice(2);
const parts = partArg.split(',');
const phone = size === 'phone';
const vp = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 };
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const errs = [];
const say = (...a) => console.log(size, ...a);
async function open(path) {
  const ctx = await b.newContext({ viewport: vp, ignoreHTTPSErrors: true, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errs.push(`${path}: ${m.text().slice(0, 140)}`));
  p.on('pageerror', (e) => errs.push(`${path}: PAGEERROR ${e.message}`));
  await p.goto(`${base}${path}${path.includes('?') ? '&' : '?'}quality=${phone ? 'low' : 'medium'}`);
  return [p, ctx];
}
const st = (p) => p.evaluate(() => { const s = window.__hall.state(); return s.name + (s.room ? ':' + s.room : ''); });
const path = (p) => new URL(p.url()).pathname;
const dialog = (p) => p.evaluate(() => { const d = document.querySelector('[role=dialog]'); return d ? (d.querySelector('h1, h2')?.textContent ?? '?').trim() : null; });
const ROOMS = ['projects', 'work', 'research', 'press', 'education', 'personal'];
if (parts.includes('doors')) {
  const [p, c] = await open('/court'); await p.waitForTimeout(6500);
  if (phone) await p.locator('.jumbo-btn').click();
  const doors = await p.evaluate(() => [...document.querySelectorAll('nav.jumbotron a')].map((a) => { const r = a.getBoundingClientRect(); return { room: a.dataset.room, name: a.querySelector('.sign')?.textContent?.trim(), meaning: a.querySelector('.meaning')?.textContent?.trim(), ja: a.querySelector('[lang=ja]')?.textContent?.trim(), icon: !!a.querySelector('svg'), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), href: a.getAttribute('href') }; }));
  say('DOORS in page order:', doors.map((d) => `${d.name}${d.ja ? '/' + d.ja : ''}${d.icon ? '+icon' : ''}@${d.x},${d.y} ${d.w}x${d.h}`).join(' | '));
  await p.screenshot({ path: `${out}/${size}-doors.png` });
  for (const d of doors) {
    const [p2, c2] = await open('/court'); await p2.waitForTimeout(6500);
    await p2.evaluate((room) => document.querySelector(`nav.jumbotron a[data-room="${room}"]`)?.click(), d.room);
    await p2.waitForFunction((r) => { const s = window.__hall.state(); return s.name === 'room' && s.room === r; }, d.room, { timeout: 25000 }).then(() => undefined, () => undefined);
    say(`DOOR ${d.name} -> ${await st(p2)} ${path(p2)} (expected ${d.room}, href ${d.href})`);
    await c2.close();
  }
  await c.close();
}
if (parts.includes('links')) {
  for (const room of ROOMS) {
    const [p, c] = await open(`/${room}`); await p.waitForFunction(() => window.__hall?.state().name === 'room', null, { timeout: 25000 }).catch(() => undefined); await p.waitForTimeout(3000);
    const links = await p.evaluate((rm) => { const seen = new Map(); for (const a of document.querySelectorAll(`a[href^="/${rm}/"]`)) { const r = a.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue; if (!seen.has(a.getAttribute('href'))) seen.set(a.getAttribute('href'), { href: a.getAttribute('href'), x: r.x, y: r.y, w: r.width, h: r.height, text: a.textContent.trim().slice(0, 20) }); } return [...seen.values()]; }, room);
    // Outline every link box on the capture so the plates, tapes, frames, flags and signs can be checked by eye.
    await p.addStyleTag({ content: 'a[href^="/' + room + '/"]{outline:2px solid #00ff66 !important;outline-offset:0 !important;}' });
    await p.waitForTimeout(300); await p.screenshot({ path: `${out}/${size}-${room}-linkboxes.png` });
    const results = [];
    for (const l of links) {
            const cx = l.x + l.w / 2, cy = l.y + l.h / 2;
      if (cx < 0 || cy < 0 || cx > vp.width || cy > vp.height) { results.push(`${l.href}: box centre (${Math.round(cx)},${Math.round(cy)}) is outside the first view; reached by looking around, not tapped here`); continue; }
      if (phone) await p.touchscreen.tap(cx, cy); else await p.mouse.click(cx, cy);
      await p.waitForTimeout(900); const d = await dialog(p); const u = path(p);
      await p.keyboard.press('Escape'); await p.waitForTimeout(700); let u2 = path(p); let n = 0;
      while (await dialog(p) && n++ < 3) { await p.keyboard.press('Escape'); await p.waitForTimeout(500); u2 = path(p); }
      results.push(`${l.href}: ${d ? 'dialog "' + d.slice(0, 18) + '"' : 'NO DIALOG'} url ${u === l.href ? 'ok' : u}; closed to ${u2}${u2 === `/${room}` ? '' : ' (not the room)'} ${await st(p)}`);
    }
    say(`/${room}: ${links.length} link boxes`); for (const r of results) say('   ', r);
    await c.close();
  }
}
if (parts.includes('controls')) {
  const [p, c] = await open('/court'); await p.waitForTimeout(7000);
  const pressed = (sel) => p.evaluate((s) => document.querySelector(s)?.getAttribute('aria-pressed'), sel);
  const m0 = await pressed('.mode-toggle'); const s0 = await pressed('.mute-toggle');
  await p.evaluate(() => document.querySelector('.mute-toggle')?.click()); await p.waitForTimeout(300); const s1 = await pressed('.mute-toggle');
  await p.evaluate(() => document.querySelector('.mute-toggle')?.click()); await p.waitForTimeout(300); const s2 = await pressed('.mute-toggle');
  say(`SOUND toggle aria-pressed ${s0} -> ${s1} -> ${s2}`);
  const tg = await p.evaluate(() => [...document.querySelectorAll('.mode-toggle, .mute-toggle')].map((e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return `${e.textContent.trim().replace(/\s+/g, ' ')} ${Math.round(r.width)}x${Math.round(r.height)} radius ${s.borderRadius} svg ${!!e.querySelector('svg')}`; }));
  say('TOGGLES', tg.join(' | '));
  const map = await p.evaluate(() => { const m = document.querySelector('.court-map'); if (!m) return null; const r = m.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), hidden: m.hidden }; });
  say('MAP', JSON.stringify(map), '(top left: x and y small)');
  const looks = await p.evaluate(() => [...document.querySelectorAll('button')].filter((e) => /look (left|right)/i.test(e.ariaLabel || e.textContent)).map((e) => { const r = e.getBoundingClientRect(); return `${e.ariaLabel || e.textContent} centre y ${Math.round(r.y + r.height / 2)} of ${innerHeight}, ${Math.round(r.width)}x${Math.round(r.height)}`; }));
  say('LOOK ARROWS', looks.join(' | '));
  const before = await p.evaluate(() => document.querySelector('[role=status]')?.textContent);
  await p.evaluate(() => [...document.querySelectorAll('button')].find((e) => /look right/i.test(e.ariaLabel || e.textContent))?.click()); await p.waitForTimeout(1500);
  const after = await p.evaluate(() => document.querySelector('[role=status]')?.textContent); say(`LOOK right: "${before}" -> "${after}"`);
  if (phone) { await p.locator('.jumbo-btn').click(); await p.waitForTimeout(500); const open1 = await p.evaluate(() => { const m = document.querySelector('.court-map'); const menu = document.querySelector('nav.jumbotron'); if (!m || !menu) return 'n/a'; const a = m.getBoundingClientRect(), bx = menu.getBoundingClientRect(); const ox = Math.min(a.right, bx.right) - Math.max(a.left, bx.left), oy = Math.min(a.bottom, bx.bottom) - Math.max(a.top, bx.top); const cover = ox > 0 && oy > 0 ? (ox * oy) / (a.width * a.height) : 0; return `map covered ${(cover * 100).toFixed(0)}% by the open menu; map hidden ${m.hidden}; map visibility ${getComputedStyle(m).visibility} opacity ${getComputedStyle(m).opacity}`; }); say('PHONE MENU open:', open1); await p.screenshot({ path: `${out}/phone-menu-open.png` }); await p.keyboard.press('Escape'); await p.waitForTimeout(400); say('Escape closes the menu:', await p.evaluate(() => document.querySelector('.jumbo-btn')?.getAttribute('aria-expanded'))); }
  // Motion toggle to simple and back.
  await p.evaluate(() => document.querySelector('.mode-toggle')?.click()); await p.waitForTimeout(1500); say(`MOTION toggle ${m0} -> ${await pressed('.mode-toggle')}, canvas ${await p.evaluate(() => document.querySelectorAll('canvas').length)}, mode ${await p.evaluate(() => document.documentElement.dataset.mode)}`);
  await c.close();
}
if (parts.includes('keys')) {
  const [p, c] = await open('/projects'); await p.waitForFunction(() => window.__hall?.state().name === 'room', null, { timeout: 25000 }).catch(() => undefined); await p.waitForTimeout(2500);
  const seq = []; let opened = null;
  for (let i = 0; i < 16; i++) { await p.keyboard.press('Tab'); const f = await p.evaluate(() => { const a = document.activeElement; const r = a?.getBoundingClientRect(); const s = a ? getComputedStyle(a) : null; return `${(a?.getAttribute('aria-label') ?? a?.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 18)}|ring ${s ? s.outlineStyle + ' ' + s.outlineWidth : ''}|${r ? Math.round(r.width) + 'x' + Math.round(r.height) : ''}`; }); seq.push(f); if (!opened && /Data/.test(f)) { await p.keyboard.press('Enter'); await p.waitForTimeout(1000); opened = `${await dialog(p)} ${path(p)}`; await p.keyboard.press('Escape'); await p.waitForTimeout(800); opened += ` -> Escape -> ${path(p)} dialog ${await dialog(p)}`; } }
  say('KEYBOARD tab order with focus ring and size:', seq.join(' > '));
  say('KEYBOARD Enter on Data:', opened);
  await c.close();
}
say('CONSOLE ERRORS', errs.length, errs.slice(0, 4));
await b.close();
