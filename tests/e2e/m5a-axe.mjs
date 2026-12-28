/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M5-A accessibility and Walk of Fame check: axe-core in motion and simple mode, then the projects walk-in.
// node tests/e2e/m5a-axe.mjs <base>
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';
const axeSrc = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const base = process.argv[2];
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const errs = [];
for (const route of ['/work', '/research', '/projects']) {
  for (const mode of ['motion', 'simple']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ignoreHTTPSErrors: true });
    const p = await ctx.newPage();
    p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errs.push(m.text().slice(0, 200)));
    await p.goto(`${base}${route}?mode=${mode}&quality=low`);
    await p.waitForTimeout(3500);
    await p.evaluate(axeSrc);
    const r = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] }));
    console.log(`AXE ${route} ${mode}: ${r.violations.length} violations`, r.violations.map((v) => `${v.id}(${v.impact},${v.nodes.length}) ${v.nodes[0].target.join(' ')}`));
    await ctx.close();
  }
}
// Walk of Fame
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ignoreHTTPSErrors: true });
const p = await ctx.newPage();
p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errs.push(m.text().slice(0, 200)));
p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
await p.goto(`${base}/court?quality=low`);
await p.waitForTimeout(5000);
await p.evaluate(() => document.querySelector('a[href="/projects"]').click());
await p.waitForFunction(() => window.__hall.state().name === 'walkIn', null, { timeout: 20000 }).catch(() => {});
await p.waitForFunction(() => { const s = window.__hall.state(); return s.name === 'room' && s.room === 'projects'; }, null, { timeout: 30000 }).catch(() => {});
await p.waitForTimeout(1000);
console.log('WOF natural walk-in end:', JSON.stringify(await p.evaluate(() => window.__hall.state())));
const links = await p.evaluate(() => [...document.querySelectorAll('#hall-stage a')].map((a) => { const r = a.getBoundingClientRect(); return `${a.getAttribute('href')} "${a.textContent.trim().slice(0, 30)}" ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`; }));
console.log('WOF links', links.length, links);
await p.screenshot({ path: process.argv[3] ? `${process.argv[3]}/wof-end.png` : undefined });
const hrefs = await p.evaluate(() => [...document.querySelectorAll('#hall-stage a')].map((a) => a.getAttribute('href')).filter((h) => h?.startsWith('/projects')));
const vis = await p.evaluate(() => [...document.querySelectorAll('#hall-stage a')].filter((a) => a.getAttribute('href')?.startsWith('/projects') && a.getBoundingClientRect().width > 40).map((a) => a.getAttribute('href')));
console.log('WOF category links', hrefs.length, 'visible', vis);
for (const h of vis.slice(0, 6)) {
  await p.evaluate((hh) => document.querySelector(`#hall-stage a[href="${hh}"]`).click(), h);
  await p.waitForTimeout(1500);
  console.log('  click', h, '->', JSON.stringify(await p.evaluate(() => window.__hall.state())), new URL(p.url()).pathname);
  await p.goBack(); await p.waitForTimeout(2500);
  const s = await p.evaluate(() => window.__hall.state());
  if (s.name !== 'room' || s.room !== 'projects') { await p.goto(`${base}/projects?quality=low`); await p.waitForTimeout(2500); }
}
console.log('CONSOLE ERRORS', errs.length, errs.slice(0, 6));
await browser.close();
