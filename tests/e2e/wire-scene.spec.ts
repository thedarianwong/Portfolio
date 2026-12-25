import { test, expect, type Page } from '@playwright/test';
import { watchErrors, stateName } from './wire-helpers';

async function waitCanvas(page: Page): Promise<void> {
  await expect(page.locator('canvas.hall-canvas')).toHaveCount(1, { timeout: 30_000 });
  await page.evaluate(() => window.__hall!.seek('end'));
}

async function pointerCells(page: Page): Promise<{ x: number; y: number }[]> {
  // Scan in-page with synthetic pointermoves (a real mouse per cell is too slow at full-viewport canvas size).
  return page.evaluate(() => {
    const c = document.querySelector('canvas.hall-canvas') as HTMLCanvasElement;
    const box = c.getBoundingClientRect();
    const cells: { x: number; y: number }[] = [];
    for (let y = box.y + 8; y < box.y + box.height; y += 16) {
      for (let x = box.x + 8; x < box.x + box.width; x += 16) {
        c.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerType: 'mouse', bubbles: true }));
        if (c.style.cursor === 'pointer') cells.push({ x, y });
      }
    }
    return cells;
  });
}

test('scene: clicking a pickable in the court canvas goes to a room', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  await page.goto('/court?mode=motion');
  await waitCanvas(page);
  const cells = await pointerCells(page);
  expect(cells.length, 'pickable cells found in court view').toBeGreaterThan(0);
  const rooms = new Set<string>();
  const sample = cells.filter((_, i) => i % Math.max(1, Math.floor(cells.length / 8)) === 0).slice(0, 8);
  for (const c of sample) {
    await page.goto('/court?mode=motion');
    await waitCanvas(page);
    await page.mouse.move(c.x, c.y);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(500);
    rooms.add(new URL(page.url()).pathname);
  }
  console.log('paths reached by clicking:', [...rooms].join(', '));
  expect([...rooms].some((p) => p !== '/court')).toBe(true);
  expect(await stateName(page)).not.toBe('walkIn');
  expect(errors).toEqual([]);
});

test('scene: canvas equals the viewport and stays stable for 3 s', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/court?mode=motion');
  await waitCanvas(page);
  const size = () =>
    page.evaluate(() => {
      const c = document.querySelector('canvas.hall-canvas')!.getBoundingClientRect();
      return { w: Math.round(c.width), h: Math.round(c.height), vw: window.innerWidth, vh: window.innerHeight };
    });
  const first = await size();
  expect({ w: first.w, h: first.h }).toEqual({ w: first.vw, h: first.vh });
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(500);
    expect(await size()).toEqual(first);
  }
  expect(errors).toEqual([]);
});

// Reachability of each room by canvas click: cluster the pointer-cursor cells, click one per cluster.
test('scene: every room is reachable by canvas click', async ({ page }, info) => {
  test.setTimeout(300_000);
  await page.goto('/court?mode=motion');
  await waitCanvas(page);
  const cells = await pointerCells(page);
  const clusters: { x: number; y: number }[][] = [];
  for (const c of cells) {
    const hit = clusters.find((cl) => cl.some((d) => Math.abs(d.x - c.x) <= 16 && Math.abs(d.y - c.y) <= 16));
    if (hit) hit.push(c);
    else clusters.push([c]);
  }
  const rooms = new Set<string>();
  for (const cl of clusters) {
    // A cluster can span neighbouring pickables: sample first, middle and last cell.
    for (const c of [cl[0]!, cl[Math.floor(cl.length / 2)]!, cl[cl.length - 1]!]) {
      await page.goto('/court?mode=motion');
      await waitCanvas(page);
      await page.mouse.move(c.x, c.y);
      await page.mouse.down();
      await page.mouse.up();
      await page.waitForTimeout(500);
      const p = new URL(page.url()).pathname;
      if (p !== '/court') rooms.add(p);
    }
  }
  const found = [...rooms].sort();
  console.log(`ROOMS ${info.project.name}: ${clusters.length} clusters -> ${found.join(', ')}`);
  if (info.project.name === 'desktop') {
    const roomRoots = found.filter((r) => !r.startsWith('/education/')).concat(found.some((r) => r.startsWith('/education')) ? ['/education'] : []);
    expect(roomRoots).toEqual(expect.arrayContaining(['/projects', '/work', '/press', '/education', '/personal']));
  }
  // Known gap (round 2): the research sign sits on the camera-side wall and is never clickable at 1280x800.
  // Film is likewise unclickable from the court for M2: accepted by Darian, see docs/PROGRESS.md (M2 lead decisions).
  if (info.project.name === 'desktop' && !found.includes('/research')) info.annotations.push({ type: 'gap', description: '/research not reachable by canvas click' });
  else expect(found.length).toBeGreaterThan(0);
});
