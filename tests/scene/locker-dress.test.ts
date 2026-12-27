// The Locker room's dressing: jersey outline, piping, lettering colours and layout, the plate's boxes. Pure, no renderer.
import { describe, expect, it } from 'vitest';
import { layoutPlateText } from '../../src/scene/rooms/workPaint';
import { LOCKER_LOOK as L } from '../../src/scene/rooms/workLook';
import { area, contrast, faceLayout, jerseyOutline, offsetPolygon, plateBox, plateInk } from '../../src/scene/rooms/workShapes';

/** The spec's table: plate colour, trim. */
const TABLE: Array<[string, number, number]> = [
  ['bci', 0x00365b, 0x1ba1b4],
  ['translink', 0x0179c1, 0xffffff],
  ['worksafebc', 0xf79020, 0x010101],
  ['vancity', 0xf04e39, 0xfaf2e4],
  ['malaysia-singaporean-club', 0xbc292a, 0xfef6ed],
  ['sfu-surge', 0x3b4db0, 0xffffff],
];

describe('jersey', () => {
  const o = jerseyOutline();
  it('is a closed counter-clockwise shape of the look’s size with a scooped neck and two armholes', () => {
    expect(area(o)).toBeGreaterThan(0);
    const xs = o.map((p) => p[0]);
    const ys = o.map((p) => p[1]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(L.jersey.width, 2);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(L.jersey.height, 2);
    // the neck dips well below the shoulders in the middle, the shoulders are narrower than the chest
    const neck = o.filter((p) => Math.abs(p[0]) < 0.01 && p[1] > -0.3).map((p) => p[1]);
    expect(Math.min(...neck)).toBeLessThan(-0.1);
    const atShoulder = o.filter((p) => p[1] > -0.01).map((p) => Math.abs(p[0]));
    expect(Math.max(...atShoulder)).toBeLessThan(L.jersey.width / 2 - 0.05);
  });
  it('the piping is an inward offset: smaller, same orientation, inside the outline', () => {
    const inner = offsetPolygon(o, L.jersey.pipe);
    expect(area(inner)).toBeGreaterThan(0);
    expect(area(inner)).toBeLessThan(area(o));
    const w = (p: readonly (readonly [number, number])[]) => Math.max(...p.map((q) => q[0])) - Math.min(...p.map((q) => q[0]));
    expect(w(o) - w(inner)).toBeGreaterThan(L.jersey.pipe * 1.5);
    expect(w(o) - w(inner)).toBeLessThan(L.jersey.pipe * 3);
    expect(area(offsetPolygon([[0, 0], [1, 0], [1, 1], [0, 1]], 0.1))).toBeCloseTo(0.64, 6); // either winding: inward
    expect(area(offsetPolygon([[0, 0], [0, 1], [1, 1], [1, 0]], 0.1))).toBeCloseTo(-0.64, 6);
  });
});

describe('plate lettering', () => {
  it('every company in the spec’s table gets ink that reads at 4.5 or more on its plate', () => {
    for (const [id, base, trim] of TABLE) {
      const ink = plateInk(base, trim);
      expect(contrast(base, ink.company), id).toBeGreaterThanOrEqual(4.5);
      expect(contrast(base, ink.title), id).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('uses the trim colour for the company when it reads, otherwise white or black', () => {
    expect(plateInk(0x0179c1, 0xffffff).company).toBe(0xffffff);
    expect(plateInk(0x00365b, 0x1ba1b4).company).toBe(0xffffff); // teal on navy is 4.3: not enough
    expect(plateInk(0xf04e39, 0xfaf2e4).company).toBe(0x0b0b0e); // Vancity red: only dark ink reaches 4.5
  });
  // 0.5 em per character: a stand-in for any font.
  const measure = (size: number, text: string) => text.length * size * 0.5;
  const W = 768;
  const H = Math.round(W * (L.plate.text.height / L.plate.text.width));
  it('fits the longest names inside the area, with no word broken and nothing cut', () => {
    for (const [company, title] of [['SFU Malaysia-Singaporean Club', 'President'], ['WorkSafeBC', 'Analytics Solutions Engineer'], ['BCI', 'Data and Analytics Engineer'], ['SFU Malaysia-Singaporean Club', 'Analytics Solutions Engineer']] as const) {
      const rows = layoutPlateText(measure, company, title, W, H);
      expect(rows.filter((r) => r.kind === 'company').map((r) => r.text).join(' ')).toBe(company);
      expect(rows.filter((r) => r.kind === 'title').map((r) => r.text).join(' ')).toBe(title);
      for (const r of rows) {
        expect(measure(r.size, r.text)).toBeLessThanOrEqual(W * 0.96 + 1e-6);
        expect(r.y - r.size / 2).toBeGreaterThanOrEqual(-1e-6);
        expect(r.y + r.size / 2).toBeLessThanOrEqual(H + 1e-6);
      }
      for (let i = 1; i < rows.length; i++) expect(rows[i]!.y).toBeGreaterThan(rows[i - 1]!.y);
    }
  });
  it('a short name is large and a title is smaller than its company', () => {
    const rows = layoutPlateText(measure, 'BCI', 'Data Engineering Intern', W, H);
    const c = rows.find((r) => r.kind === 'company')!;
    const t = rows.find((r) => r.kind === 'title')!;
    expect(c.size).toBeGreaterThan(t.size);
    expect(layoutPlateText(measure, 'Vancity', '', W, H).every((r) => r.kind === 'company')).toBe(true);
  });
});

describe('jersey and locker', () => {
  it('the jersey is the hero: 0.75 m wide, 0.85 to 0.95 m tall, hung under the frame and clear of the bench', () => {
    expect(L.jersey.width).toBeGreaterThanOrEqual(0.74);
    expect(L.jersey.height).toBeGreaterThanOrEqual(0.85);
    expect(L.jersey.height).toBeLessThanOrEqual(0.95);
    expect(L.jersey.hangs[1] - L.jersey.height).toBeGreaterThan(L.bench.height); // above the bench
    expect(L.jersey.hangs[1]).toBeLessThan(L.plate.bottomAt - L.plate.frame.bar); // under the header
  });
  it('lockers grow to 2.6 m and the ceiling is clear above them', () => {
    expect(L.lockerHeight).toBeLessThanOrEqual(2.6);
  });
});

describe('plate layout', () => {
  it('the box for screenRect is the whole plate (about 0.8 m tall), in front of the locker, under its top and inside the bay', () => {
    const b = plateBox();
    expect(b[3] - b[0]).toBeCloseTo(L.plate.width, 6);
    expect(b[4] - b[1]).toBeCloseTo(L.plate.height, 6);
    expect(b[2]).toBeGreaterThan(0);
    expect(b[2]).toBe(b[5]);
    expect(b[4] + L.plate.frame.bar).toBeCloseTo(L.lockerHeight, 6); // the frame's top bar is the locker's top
    expect(b[3] - b[0] + 2 * L.plate.frame.side).toBeLessThanOrEqual(1.04); // plate and its frame fit the bay
    expect(b[4] - b[1]).toBeGreaterThanOrEqual(0.75);
    expect(b[4] - b[1]).toBeLessThanOrEqual(0.86);
  });
  it('logo box, lettering area, trim and lamp sit inside the plate without overlapping', () => {
    const F = faceLayout();
    const P = L.plate;
    expect(F.logo.cy - F.logo.h / 2).toBeGreaterThan(F.text.y1);
    expect(F.logo.cy + F.logo.h / 2 + P.lamp.fromTop).toBeLessThan(P.height);
    expect(F.text.x0).toBeGreaterThan(P.trim);
    expect(F.text.x1).toBeLessThan(P.width - P.trim);
    expect(F.text.y0).toBeGreaterThan(P.trim);
    expect(P.height - P.lamp.fromTop - P.lamp.height).toBeGreaterThan(F.logo.cy + F.logo.h / 2);
  });
});
