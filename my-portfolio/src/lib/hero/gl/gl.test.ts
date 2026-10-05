import { describe, expect, it } from 'vitest';
import { accentAt, accentRgb, hexToRgb } from './accent';
import { HERO_OBJECTS, resolveObject } from './objects';

describe('hexToRgb', () => {
  it('parses a six-digit hex to 0..1', () => {
    expect(hexToRgb('#ffffff')).toEqual([1, 1, 1]);
    expect(hexToRgb('#000000')).toEqual([0, 0, 0]);
    const [r, g, b] = hexToRgb('#ffb224');
    expect(r).toBeCloseTo(1, 5);
    expect(g).toBeCloseTo(178 / 255, 5);
    expect(b).toBeCloseTo(36 / 255, 5);
  });

  it('falls back rather than producing NaN uniforms', () => {
    // A NaN uniform silently blanks the whole object, so this must never throw
    // and must never return a non-finite component.
    for (const bad of ['', 'nope', '#fff', '#12345g']) {
      expect(hexToRgb(bad).every(Number.isFinite)).toBe(true);
    }
  });
});

describe('accentRgb', () => {
  it('differs between light and dark for the same accent', () => {
    expect(accentRgb('amber', 'light')).not.toEqual(accentRgb('amber', 'dark'));
  });

  it('falls back to amber for an unknown accent', () => {
    expect(accentRgb('chartreuse', 'dark')).toEqual(accentRgb('amber', 'dark'));
  });
});

describe('accentAt', () => {
  const accents = ['amber', 'bull'];

  it('returns the exact accent at an integer position', () => {
    expect(accentAt(0, accents, 'dark')).toEqual(accentRgb('amber', 'dark'));
    expect(accentAt(1, accents, 'dark')).toEqual(accentRgb('bull', 'dark'));
  });

  it('blends across the boundary instead of snapping', () => {
    const a = accentRgb('amber', 'dark');
    const b = accentRgb('bull', 'dark');
    const mid = accentAt(0.5, accents, 'dark');
    for (let k = 0; k < 3; k++) {
      expect(mid[k]).toBeCloseTo((a[k] + b[k]) / 2, 6);
    }
  });

  it('clamps outside the act range', () => {
    expect(accentAt(-4, accents, 'dark')).toEqual(accentRgb('amber', 'dark'));
    expect(accentAt(99, accents, 'dark')).toEqual(accentRgb('bull', 'dark'));
  });

  it('survives an empty accent list', () => {
    expect(accentAt(0, [], 'dark').every(Number.isFinite)).toBe(true);
  });
});

describe('resolveObject', () => {
  it('resolves by id and by 1-based index', () => {
    expect(resolveObject('signal').id).toBe('signal');
    expect(resolveObject('SIGNAL').id).toBe('signal');
    expect(resolveObject('2').id).toBe(HERO_OBJECTS[1].id);
  });

  it('falls back to the first candidate for junk or nothing', () => {
    for (const bad of [null, '', '0', '9', 'banana', '1.5']) {
      expect(resolveObject(bad).id).toBe(HERO_OBJECTS[0].id);
    }
  });
});

describe('shader sources', () => {
  it('gives every candidate a unique id and a pitch', () => {
    const ids = HERO_OBJECTS.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const o of HERO_OBJECTS) {
      expect(o.name.length).toBeGreaterThan(0);
      expect(o.pitch.length).toBeGreaterThan(0);
    }
  });

  it('assembles each source exactly once from head + variant + main', () => {
    // The sources are concatenated strings, so a copy-paste slip produces a
    // duplicate main() or a missing map() -- which fails at shader compile
    // time in the browser, where it is far more expensive to notice.
    for (const o of HERO_OBJECTS) {
      const count = (needle: string) => o.frag.split(needle).length - 1;
      expect(count('void main()'), `${o.id} main`).toBe(1);
      expect(count('float map(vec3 p)'), `${o.id} map`).toBe(1);
      expect(count('vec3 material('), `${o.id} material`).toBe(1);
      expect(count('#define BOUND'), `${o.id} bound`).toBe(1);
      expect(count('precision highp float;'), `${o.id} precision`).toBe(1);
    }
  });

  it('declares every uniform the renderer sets', () => {
    // createGLRenderer uploads these five every frame. A uniform declared on
    // one side only is a silently black object.
    for (const o of HERO_OBJECTS) {
      for (const u of ['uRes', 'uAct', 'uTime', 'uDark', 'uAccent']) {
        expect(o.frag, `${o.id} ${u}`).toContain(`uniform`);
        expect(o.frag, `${o.id} ${u}`).toContain(u);
      }
    }
  });

  it('emits no #version directive, so one source serves webgl1 and webgl2', () => {
    for (const o of HERO_OBJECTS) {
      expect(o.frag).not.toContain('#version');
    }
  });
});
