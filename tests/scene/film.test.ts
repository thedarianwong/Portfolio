// The film pass's room state: named numbers per room, a smooth blend, an instant set when the change is covered, and black stays black.
import { describe, expect, it } from 'vitest';
import { coverOf, createFilm, FILM_BLEND_SECONDS, FILM_DETAIL, FILM_ROOMS, FilmBlend } from '../../src/scene/film';

const ROOMS = ['court', 'projects', 'work', 'research', 'press', 'education', 'personal'] as const;

describe('film numbers', () => {
  it('every place has its own numbers, in range', () => {
    for (const r of ROOMS) {
      const f = FILM_ROOMS[r];
      expect(f.sun, r).toBeGreaterThan(0);
      expect(f.sun, r).toBeLessThanOrEqual(1);
      expect(f.bloom, r).toBeGreaterThan(0);
      expect(f.bloom, r).toBeLessThanOrEqual(1);
      expect(f.focus, r).toBeGreaterThanOrEqual(0.4); // the edges fall back, never to black
      expect(f.focus, r).toBeLessThan(1);
      for (const c of f.shade) expect(c, r).toBeLessThan(0.1); // the shade is a tint, never a lift
    }
  });
  it('the gym with the lights low has the least sun', () => {
    for (const r of ROOMS) if (r !== 'personal') expect(FILM_ROOMS.personal.sun).toBeLessThan(FILM_ROOMS[r].sun);
  });
  it('phones get fewer depth reads and no dust; the other tiers the full pass', () => {
    expect(FILM_DETAIL.low.inkReads).toBeLessThan(FILM_DETAIL.medium.inkReads);
    expect(FILM_DETAIL.low.motes).toBe(false);
    expect(FILM_DETAIL.high).toEqual(FILM_DETAIL.medium);
  });
});

describe('FilmBlend', () => {
  it('starts in the room it is given, at rest', () => {
    const b = new FilmBlend('work');
    expect(b.current.sun).toBe(FILM_ROOMS.work.sun);
    expect(b.moving()).toBe(false);
  });
  it('a covered change is set at once', () => {
    const b = new FilmBlend('court');
    b.setRoom('personal', true);
    expect(b.current.sun).toBe(FILM_ROOMS.personal.sun);
    expect(b.current.bloom).toBe(FILM_ROOMS.personal.bloom);
    expect(b.moving()).toBe(false);
  });
  it('a change in view glides: court to Shoot Around moves monotonically and arrives', () => {
    const b = new FilmBlend('court');
    b.setRoom('personal', false);
    expect(b.current.sun).toBe(FILM_ROOMS.court.sun); // nothing jumps on the change itself
    let last = b.current.sun;
    for (let i = 0; i < 60; i++) {
      b.step(1 / 60);
      expect(b.current.sun).toBeLessThanOrEqual(last);
      expect(b.current.sun).toBeGreaterThanOrEqual(FILM_ROOMS.personal.sun);
      last = b.current.sun;
    }
    // after the blend time it is most of the way there; it settles soon after
    const gone = Math.abs(b.current.sun - FILM_ROOMS.personal.sun) / Math.abs(FILM_ROOMS.court.sun - FILM_ROOMS.personal.sun);
    expect(FILM_BLEND_SECONDS).toBeLessThan(1);
    expect(gone).toBeLessThan(0.06);
    for (let i = 0; i < 240; i++) b.step(1 / 60);
    expect(b.moving()).toBe(false);
  });
  it('a big frame gap never overshoots, and a zero or bad step does nothing', () => {
    const b = new FilmBlend('court');
    b.setRoom('press', false);
    b.step(0);
    b.step(Number.NaN);
    expect(b.current.sun).toBe(FILM_ROOMS.court.sun);
    b.step(100);
    expect(b.current.sun).toBeCloseTo(FILM_ROOMS.press.sun, 6);
  });
  it('a change made mid-blend turns toward the new room from where it is', () => {
    const b = new FilmBlend('court');
    b.setRoom('personal', false);
    for (let i = 0; i < 20; i++) b.step(1 / 60);
    const mid = b.current.sun;
    b.setRoom('court', false);
    expect(b.current.sun).toBe(mid);
    b.step(1 / 60);
    expect(b.current.sun).toBeGreaterThan(mid);
  });
  it('settle() puts a held frame at rest', () => {
    const b = new FilmBlend('court');
    b.setRoom('research', false);
    b.settle();
    expect(b.current.shade).toEqual([...FILM_ROOMS.research.shade]);
  });
});

describe('black stays black', () => {
  it('no light, no added light; the cover comes up smoothly by 0.03', () => {
    expect(coverOf([0, 0, 0])).toBe(0);
    expect(coverOf([])).toBe(0);
    expect(coverOf([0.01])).toBeGreaterThan(0);
    expect(coverOf([0.01])).toBeLessThan(1);
    expect(coverOf([0.03])).toBe(1);
    expect(coverOf([0.16])).toBe(1); // a dim house (Shoot Around, the rafters) is a lit picture: the shade shows as in the approved look
    expect(coverOf([0, 1, 0.3])).toBe(1);
  });
  it('the film keeps the cover it is told, and its shader numbers follow the blend on sync', () => {
    const f = createFilm('court');
    f.cover = 0;
    f.blend.setRoom('personal', true);
    expect(() => f.sync()).not.toThrow();
    expect(f.blend.current.bloom).toBe(FILM_ROOMS.personal.bloom);
    expect(() => f.setClear([{ x0: 0.1, y0: 0.1, x1: 0.2, y1: 0.2 }])).not.toThrow();
  });
});
