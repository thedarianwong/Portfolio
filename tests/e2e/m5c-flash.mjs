/* eslint-disable no-undef -- this script mixes Node code and code that runs in the page (window, document) */
// M5-C: plays the real intro on a phone, records the first seconds on the court and counts frames that are
// not the court (its floor is dark). Needs ImageMagick. node tests/e2e/m5c-flash.mjs <out dir> [low|medium|high] [gl] [port] [seconds]
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
const [S, q = 'low', gl = '', port = '4180', secs = '9'] = process.argv.slice(2);
const out = `${S}/flash-${q}${gl}`; rmSync(out, { recursive: true, force: true }); mkdirSync(out);
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, ignoreHTTPSErrors: true }); const p = await c.newPage(); const cdp = await c.newCDPSession(p);
const frames = []; cdp.on('Page.screencastFrame', (f) => { frames.push([Date.now(), f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => undefined); });
await p.goto(`https://localhost:${port}/?quality=${q}${gl ? '&forceWebGL=1' : ''}`); await p.waitForTimeout(6000);
let made = false; for (let i = 0; i < 12 && !made; i++) { await p.locator('.door-shoot').click().catch(() => {}); for (let k = 0; k < 80 && !made; k++) { made = (await p.evaluate(() => window.__hall.state().name)) !== 'frontDoor'; await p.waitForTimeout(50); } }
await p.waitForFunction(() => window.__hall.state().name === 'court', null, { timeout: 20000 }); const t0 = Date.now();
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 50, maxWidth: 98, maxHeight: 211 }); await p.waitForTimeout(+secs * 1000); await b.close();
// Mean brightness of the floor area tells the court from anything else.
let bad = [];
for (const [i, [t, d]] of frames.entries()) { const f = `${out}/${String(i).padStart(4, '0')}_${t - t0}.jpg`; writeFileSync(f, Buffer.from(d, 'base64')); }
const lines = execFileSync('sh', ['-c', `cd ${out} && magick *.jpg -crop 60x40+19+155 +repage -colorspace Gray -format "%[fx:mean] %f\\n" info:`], { maxBuffer: 1e8 }).toString().trim().split('\n');
bad = lines.map((l) => l.split(' ')).filter(([m]) => +m < 0.25); console.log(q, gl || 'webgpu', 'frames', frames.length, 'bad', bad.length, bad.slice(0, 40).map(([, f]) => f.split('_')[1].replace('.jpg', '')).join(' '));
