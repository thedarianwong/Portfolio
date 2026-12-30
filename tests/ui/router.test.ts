import { describe, expect, it } from 'vitest';
import { normalizePath, pathFor, stateFor } from '../../src/state/router';
import { createFixtureContent, fixtureRoutes } from './fixtures';

const content = createFixtureContent();

describe('pathFor and stateFor (FR-6, FR-7)', () => {
  it('has 36 fixture routes: the court, six rooms, three frames, 25 exhibits', () => {
    expect(fixtureRoutes()).toHaveLength(36);
  });

  it('round-trips every route in motion mode', () => {
    for (const route of fixtureRoutes()) {
      const state = stateFor(route, 'motion', content);
      expect(state, route).not.toBeNull();
      if (state !== null) expect(pathFor(state), route).toBe(route);
    }
  });

  it('round-trips every route but / in simple mode, where / lands on the court', () => {
    for (const route of fixtureRoutes().filter((r) => r !== '/')) {
      const state = stateFor(route, 'simple', content);
      expect(state && pathFor(state), route).toBe(route);
    }
    expect(stateFor('/', 'simple', content)).toEqual({ name: 'court' });
  });

  it('normalises trailing slashes, queries and hashes', () => {
    expect(normalizePath('/work/')).toBe('/work');
    expect(normalizePath('/work?x=1#top')).toBe('/work');
    expect(normalizePath('')).toBe('/');
    expect(stateFor('/projects/data/', 'motion', content)).toEqual({ name: 'room', room: 'projects', category: 'data' });
  });

  it('returns null for unknown and wrong-room paths', () => {
    for (const path of ['/nope', '/work/factor-research', '/research/bci', '/projects/hockey', '/court/x', '/work/bci/extra', '/__proto__']) {
      expect(stateFor(path, 'motion', content), path).toBeNull();
    }
  });

  it('never returns a walk-in or the front door for a route other than /', () => {
    for (const route of fixtureRoutes().filter((r) => r !== '/')) {
      expect(['walkIn', 'reveal', 'frontDoor']).not.toContain(stateFor(route, 'motion', content)?.name);
    }
  });

  it('lands each of the seven interests in the Shoot Around and nowhere else', () => {
    const ids = ['basketball', 'badminton', 'volleyball', 'photography-videography', 'building-projects', 'stock-market', 'shows-and-anime'];
    for (const id of ids) {
      expect(stateFor(`/personal/${id}`, 'motion', content), id).toEqual({ name: 'exhibit', room: 'personal', id });
      expect(pathFor({ name: 'exhibit', room: 'personal', id })).toBe(`/personal/${id}`);
      expect(stateFor(`/press/${id}`, 'motion', content), id).toBeNull();
    }
    expect(stateFor('/personal', 'motion', content)).toEqual({ name: 'room', room: 'personal' });
    expect(stateFor('/press', 'motion', content)).toEqual({ name: 'room', room: 'press' });
  });

  it('maps the transient states to the URL they are heading for', () => {
    expect(pathFor({ name: 'reveal' })).toBe('/');
    expect(pathFor({ name: 'walkIn', room: 'research' })).toBe('/research');
  });
});
