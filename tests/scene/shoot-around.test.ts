// Shoot Around's scene half: the signs come from the data, the icons from their ids, and everything rests at 0.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { SIGNS } from '../../src/paths/roomSets';
import { createShootAround, interestsOf } from '../../src/scene/shootAround';
import { fitName } from '../../src/scene/shootNames';
import { isShown, projectMesh } from '../../src/scene/readable';
import { hasIcon } from '../../src/scene/shootDraw';
import { iconMove } from '../../src/scene/shootIcons';
import { isShootLevel, restLight, SHOOT_LEVELS } from '../../src/scene/shootLevels';

const ex = (id: string, room = 'personal'): { id: string; title: string; room: string } => ({ id, title: id, room });

describe('interests', () => {
  it('are the personal exhibits in order, at most as many as the arc takes', () => {
    const list = [ex('a'), ex('x', 'work'), ...Array.from({ length: 9 }, (_, i) => ex(`i${i}`))];
    const got = interestsOf(list).map((e) => e.id);
    expect(got).toHaveLength(SIGNS.most);
    expect(got.slice(0, 3)).toEqual(['a', 'i0', 'i1']);
  });
});

describe('icons', () => {
  it('the seven interests have a drawing, and an unknown id does not (it gets the plain outline)', () => {
    for (const id of ['basketball', 'badminton', 'volleyball', 'photography-videography', 'building-projects', 'stock-market', 'shows-and-anime']) expect(hasIcon(id), id).toBe(true);
    expect(hasIcon('interest-1')).toBe(false);
  });
  it('each move starts and ends at rest, and an unknown id never moves', () => {
    for (const id of ['basketball', 'badminton', 'volleyball', 'photography-videography', 'building-projects', 'stock-market', 'shows-and-anime', 'nope']) {
      expect(iconMove(id, 0)).toEqual({ rot: 0, dy: 0, sx: 1, blink: 1, mask: 1 });
      expect(iconMove(id, 1)).toEqual({ rot: 0, dy: 0, sx: 1, blink: 1, mask: 1 });
    }
    expect(iconMove('nope', 0.5)).toEqual({ rot: 0, dy: 0, sx: 1, blink: 1, mask: 1 });
    expect(iconMove('stock-market', 0.3).mask).toBeLessThan(1);
    expect(iconMove('basketball', 0.3).rot).not.toBe(0);
  });
});

describe('names', () => {
  const measure = (t: string, px: number): number => t.length * px * 0.55;
  it('stay on one line when they fit, split in two when they do not, and shrink last', () => {
    expect(fitName(measure, 'Stock Market', 200, 30, 12).lines).toHaveLength(1);
    const long = fitName(measure, 'Photography & Videography', 200, 30, 12);
    expect(long.lines).toHaveLength(2);
    expect(Math.max(...long.lines.map((l) => measure(l, long.px)))).toBeLessThanOrEqual(200);
  });
});

describe('levels', () => {
  it('the finished arc and ball go out with the key light, a shot in the air never does', () => {
    expect(restLight(1, 0)).toBe(0);
    expect(restLight(1, 1)).toBe(1);
    expect(restLight(0.5, 0)).toBe(1);
  });
  it('are the three of the contract', () => {
    expect([...SHOOT_LEVELS]).toEqual(['shoot:key', 'shoot:play', 'shoot:flight']);
    expect(isShootLevel('shoot:key')).toBe(true);
    expect(isShootLevel('room:key')).toBe(false);
  });
});

describe('signs and the film mask', () => {
  const ex7 = Array.from({ length: 7 }, (_, i) => ex(`i${i}`));
  const built = (): ReturnType<typeof createShootAround> => createShootAround({ exhibits: ex7 as never, tier: 'low', moveBall: () => {} });
  it('every sign has its own readable box (its proxy), none of them instanced, each within the zone limit from the end pose', () => {
    const sa = built();
    const marked: THREE.Mesh[] = [];
    sa.group.traverse((o) => {
      if (o.userData.readable === true) marked.push(o as THREE.Mesh);
    });
    expect(marked).toHaveLength(7);
    expect(marked.every((m) => !(m as THREE.InstancedMesh).isInstancedMesh)).toBe(true);
    expect(new Set(marked)).toEqual(new Set(sa.proxies));
    sa.group.updateMatrixWorld(true);
    const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
    cam.position.set(2, 1.6, -2);
    cam.lookAt(-0.35, 4.7, -8.6);
    cam.updateMatrixWorld();
    for (const m of sa.proxies) expect(projectMesh(m, cam), 'a sign box over the limit would get no zone').not.toBeNull();
    sa.dispose();
  });
  it('a sign counts once it is lit and follows a wide to tall relayout', () => {
    const sa = built();
    expect(sa.proxies.every((m) => !isShown(m))).toBe(true);
    sa.setLevel('shoot:key', 1);
    sa.setLevel('shoot:flight', 1);
    expect(sa.proxies.some((m) => isShown(m))).toBe(true);
    const wide = sa.proxies[0]!.position.clone();
    sa.update({ position: { x: 0, z: -4.6 }, aspect: 0.5 });
    expect(sa.proxies[0]!.position.equals(wide)).toBe(false);
    sa.dispose();
  });
});
