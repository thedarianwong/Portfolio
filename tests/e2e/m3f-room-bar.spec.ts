import { test, expect, type Page } from '@playwright/test';

// M3-F: in every room the bar controls (Back to court, Motion, Sound and, in motion mode, the collapsed
// jumbotron button) never overlap by bounding box, are at least 44 px, and each really receives a tap
// at its centre. Run in motion and in simple mode, at 390x844 and 1280x800 (the two projects).

const ROOMS = ['projects', 'work', 'research', 'education', 'press', 'personal'];
const CONTROLS: Record<'motion' | 'simple', Array<[string, string]>> = {
  motion: [['back', '.back-to-court'], ['motion', '.mode-toggle'], ['sound', '.mute-toggle'], ['jumbotron', '.jumbo-btn']],
  simple: [['back', '.back-to-court'], ['motion', '.mode-toggle'], ['sound', '.mute-toggle']],
};
const SCENE = '**/assets/scene-*.js';

interface Box { name: string; x: number; y: number; w: number; h: number }

async function boxes(page: Page, mode: 'motion' | 'simple'): Promise<Box[]> {
  const out: Box[] = [];
  for (const [name, sel] of CONTROLS[mode]) {
    const loc = page.locator(sel).first();
    await expect(loc, `${name} is on the page`).toBeVisible();
    const b = (await loc.boundingBox())!;
    out.push({ name, x: b.x, y: b.y, w: b.width, h: b.height });
  }
  return out;
}

/** A pointerdown listener records what was hit; the tap is a real touch (portrait) or mouse press. */
async function tapCentre(page: Page, sel: string, touch: boolean): Promise<{ hit: string; inside: boolean; navigated: boolean }> {
  // Decided inside the press, before a link navigates the page away.
  await page.evaluate((s) => {
    const w = window as unknown as { __hit: string; __inside: boolean };
    w.__hit = '';
    w.__inside = false;
    window.addEventListener('pointerdown', (e) => {
      const t = e.target as Element;
      w.__hit = `${t.tagName.toLowerCase()}.${(t.className?.toString() ?? '').trim().split(/\s+/)[0] ?? ''}`;
      const target = document.querySelector(s);
      w.__inside = !!target && (target === t || target.contains(t));
    }, { capture: true, once: true });
  }, sel);
  const b = (await page.locator(sel).first().boundingBox())!;
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await page.waitForTimeout(100);
  // A link press can navigate: if the page changed, the record is gone, so fall back to what we saw.
  return page.evaluate(() => {
    const w = window as unknown as { __hit?: string; __inside?: boolean };
    return { hit: w.__hit ?? '(navigated)', inside: w.__inside ?? false, navigated: w.__hit === undefined };
  });
}

const WIDTHS: Array<number | null> = [null, 344, 360, 375];

for (const width of WIDTHS) {
for (const mode of ['motion', 'simple'] as const) {
  if (width !== null && mode === 'simple') continue;
  for (const room of ROOMS) {
    const label = width === null ? '' : ` at ${width} px`;
    test(`${room} (${mode})${label}: bar controls are >= 44 px, on screen, never overlap, and receive a tap at their centre`, async ({ page }, info) => {
      test.skip(width !== null && info.project.name !== 'portrait', 'narrow-phone widths run on the portrait project');
      test.setTimeout(60_000);
      if (width !== null) await page.setViewportSize({ width, height: 844 });
      const touch = info.project.name === 'portrait';
      // The court chunk is held back (never answered) so software GL does not slow the pointer events;
      // what is held is aborted at the end, pass or fail.
      const held: Array<{ abort: () => Promise<void> }> = [];
      await page.route(SCENE, (route) => void held.push(route));
      try {
        await page.goto(`/${room}?mode=${mode}&quality=low`);
        const list = await boxes(page, mode);
        const vw = page.viewportSize()!.width;
        for (const b of list) {
          expect(b.x, `${b.name} left edge on screen in ${room}`).toBeGreaterThanOrEqual(0);
          expect(b.x + b.w, `${b.name} right edge on screen in ${room} (${vw} px wide)`).toBeLessThanOrEqual(vw);
          expect(b.w, `${b.name} width in ${room}`).toBeGreaterThanOrEqual(44);
          expect(b.h, `${b.name} height in ${room}`).toBeGreaterThanOrEqual(44);
        }
        for (let i = 0; i < list.length; i++) {
          for (let j = i + 1; j < list.length; j++) {
            const a = list[i]!;
            const c = list[j]!;
            const overlap = a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h;
            expect(overlap, `${a.name} overlaps ${c.name} in ${room} (${JSON.stringify(a)} ${JSON.stringify(c)})`).toBe(false);
          }
        }
        // A real tap at each control's centre must reach that control (not something stacked above it).
        for (const [name, sel] of CONTROLS[mode]) {
          await page.goto(`/${room}?mode=${mode}&quality=low`);
          await expect(page.locator(sel).first()).toBeVisible();
          const r = await tapCentre(page, sel, touch);
          const ok = r.inside || (r.navigated && name === 'back' && new URL(page.url()).pathname === '/');
          expect(ok, `a tap at the centre of ${name} in ${room} hit ${r.hit}`).toBe(true);
        }
      } finally {
        for (const r of held.splice(0)) await r.abort().catch(() => undefined);
        await page.unroute(SCENE).catch(() => undefined);
      }
    });
  }
}
}
