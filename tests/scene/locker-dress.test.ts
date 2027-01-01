// The Locker room's dressing: jersey outline, piping, lettering colours and layout, the plate's boxes. Pure, no renderer.
import { describe, expect, it } from 'vitest';
import { layoutPlateText, PLATE_PAD } from '../../src/scene/rooms/workPaint';
import { LOCKER_LOOK as L } from '../../src/scene/rooms/workLook';
import { area, contrast, jerseyOutline, offsetPolygon, plateBox, plateInk, plateTone, tonedPlate } from '../../src/scene/rooms/workShapes';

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
  it('a mid-tone plate moves away from its lettering, deeper under light ink and lighter under dark; a dark plate stays', () => {
    for (const [id, base, trim] of TABLE) {
      const ink = plateInk(base, trim).title;
      const k = plateTone(base, ink);
      if (contrast(base, ink) >= 7) expect(k, id).toBe(1);
      else if (ink === 0xffffff) expect(k, id).toBeLessThan(1);
      else expect(k, id).toBeGreaterThan(1);
    }
  });

  it('after toning, the title and the company ink read at 4.5 : 1 or more on the plate as painted, on every plate', () => {
    for (const [id, base] of TABLE) {
      const trim = TABLE.find((t) => t[0] === id)![2];
      const ink = plateInk(base, trim);
      const fill = tonedPlate(base, ink.title);
      expect(contrast(fill, ink.title), `${id} title`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(fill, ink.company), `${id} company`).toBeGreaterThanOrEqual(4.5);
    }
  });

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
  // 0.5 em per character: a stand-in for any font (the real stack is narrower).
  const measure = (size: number, text: string) => text.length * size * 0.5;
  const W = 768;
  const H = Math.round(W * (L.plate.height / L.plate.width));
  // The spec's dates, as the page will hold them (content-dev is changing `year` to these).
  const CASES = [
    ['TransLink', 'Software Test Analyst', 'Jan 2024 - Sep 2024'],
    ['WorkSafeBC', 'Analytics Solutions Engineer', 'Jan 2025 - Dec 2025'],
    ['Vancity', 'Data and People Analytics', 'May 2026 - Aug 2026'],
    ['BCI', 'Data and Analytics Engineer', 'Sep 2026 - Present'],
    ['SFU Malaysia-Singaporean Club', 'President', 'May 2024 - Apr 2025'],
    ['SFU Surge', 'HR Coordinator', 'Sep 2023 - Oct 2025'],
    ['SFU Malaysia-Singaporean Club', 'Analytics Solutions Engineer', 'May 2024 - Apr 2025'], // the longest of each
  ] as const;
  it('keeps at least 8% clear space on every side of the lettering, with the three lines balanced as a block', () => {
    expect(PLATE_PAD).toBeGreaterThanOrEqual(0.08);
    for (const [company, title, dates] of CASES) {
      const rows = layoutPlateText(measure, company, title, dates, W, H);
      const box = rows.map((r) => ({ l: (W - measure(r.size, r.text)) / 2, r: (W + measure(r.size, r.text)) / 2, t: r.y - (r.size * 1.08) / 2, b: r.y + (r.size * 1.08) / 2 }));
      const left = Math.min(...box.map((x) => x.l));
      const right = W - Math.max(...box.map((x) => x.r));
      const top = Math.min(...box.map((x) => x.t));
      const bottom = H - Math.max(...box.map((x) => x.b));
      for (const [side, clear, total] of [['left', left, W], ['right', right, W], ['top', top, H], ['bottom', bottom, H]] as const) expect(clear / total, `${company} ${side}`).toBeGreaterThanOrEqual(0.08);
    }
  });
  it('shows the company, title and dates whole and in that order, with sizes falling: the company is largest, then the title, then the dates', () => {
    for (const [company, title, dates] of CASES) {
      const rows = layoutPlateText(measure, company, title, dates, W, H);
      expect(rows.filter((r) => r.kind === 'company').map((r) => r.text).join(' ').replace(/- /g, '-'), company).toBe(company);
      expect(rows.filter((r) => r.kind === 'title').map((r) => r.text).join(' '), company).toBe(title);
      expect(rows.filter((r) => r.kind === 'dates').map((r) => r.text), company).toEqual([dates]);
      const kinds = rows.map((r) => r.kind);
      expect([...kinds].sort((a, b) => ['company', 'title', 'dates'].indexOf(a) - ['company', 'title', 'dates'].indexOf(b))).toEqual(kinds);
      const size = (k: string) => rows.find((r) => r.kind === k)!.size;
      expect(size('company')).toBeGreaterThan(size('title'));
      expect(size('title')).toBeGreaterThan(size('dates'));
      for (let i = 1; i < rows.length; i++) expect(rows[i]!.y).toBeGreaterThan(rows[i - 1]!.y);
    }
  });
  it('keeps the company, the rule and the dates at the same height and size on every plate, whether the role has one line or two', () => {
    const fits = CASES.filter(([c]) => !c.includes('Malaysia')); // a company too wide for one line wraps, and moves the grid
    const all = fits.map(([c, t, d]) => layoutPlateText(measure, c, t, d, W, H));
    const twoLine = layoutPlateText(measure, 'BCI', 'Data and People Analytics and Some Extra Words', 'Sep 2026 - Present', W, H);
    expect(twoLine.filter((r) => r.kind === 'title').length).toBe(2);
    for (const rows of [...all, twoLine]) {
      const ref = all[0]!;
      for (const kind of ['company', 'dates'] as const) {
        const [a, b] = [rows.find((r) => r.kind === kind)!, ref.find((r) => r.kind === kind)!];
        expect(a.y, kind).toBeCloseTo(b.y, 6);
        expect(a.size, kind).toBeCloseTo(b.size, 6);
      }
    }
  });
  it('centres a one-line role in the room reserved for two', () => {
    const one = layoutPlateText(measure, 'BCI', 'Analyst', 'Sep 2026 - Present', W, H);
    const two = layoutPlateText(measure, 'BCI', 'Data and People Analytics and Some Extra Words', 'Sep 2026 - Present', W, H);
    const mid = (r: typeof one) => { const t = r.filter((x) => x.kind === 'title'); return (t[0]!.y + t[t.length - 1]!.y) / 2; };
    expect(mid(one)).toBeCloseTo(mid(two), 6);
  });
  it('a short name is large, and the title and dates stay readable: at least 9.5% and 8% of the plate height', () => {
    const rows = layoutPlateText(measure, 'BCI', 'Data and Analytics Engineer', 'Sep 2026 - Present', W, H);
    expect(rows.find((r) => r.kind === 'company')!.size).toBeGreaterThan(H * 0.15);
    expect(rows.find((r) => r.kind === 'title')!.size).toBeGreaterThanOrEqual(H * 0.095); // Darian: the role and dates use the plate's height
    expect(rows.find((r) => r.kind === 'dates')!.size).toBeGreaterThanOrEqual(H * 0.08);
  });
  it('a missing title or dates just leaves them out', () => {
    expect(layoutPlateText(measure, 'Vancity', '', '', W, H).every((r) => r.kind === 'company')).toBe(true);
    expect(layoutPlateText(measure, 'Vancity', 'Analyst', '', W, H).map((r) => r.kind)).toEqual(['company', 'title']);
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
  it('the jersey logo patch is 0.3 to 0.375 m wide, centred between the neckline and the top hem stripe with clear space both sides, inside the jersey', () => {
    const JL = L.jersey.logo;
    expect(JL.size).toBeGreaterThanOrEqual(0.3);
    expect(JL.size).toBeLessThanOrEqual(0.375);
    const top = JL.centreY + JL.size / 2;
    const bottom = JL.centreY - JL.size / 2;
    expect(top).toBeLessThan(-0.16 * (L.jersey.height / 0.58)); // under the neck scoop
    expect(bottom).toBeGreaterThan(-0.793 * L.jersey.height); // above the first hem stripe
    expect(JL.size).toBeLessThan(L.jersey.width * 0.6);
    const mid = (-0.16 * (L.jersey.height / 0.58) + -0.793 * L.jersey.height) / 2;
    expect(Math.abs(JL.centreY - mid)).toBeLessThan(0.02);
    expect(top + 0.16 * (L.jersey.height / 0.58)).toBeLessThan(-0.03); // clear space under the neckline
  });
});
