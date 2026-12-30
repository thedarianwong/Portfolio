import { describe, expect, it } from 'vitest';
import { EXHIBITS } from './exhibits';
import { HALL_OF, ROOM_NAMES } from './content';
import { createContent } from './content';
import { renderPage } from './pages';
import { routes } from './routes';
import { loadStory } from './stories';

describe('createContent', () => {
  const content = createContent();

  it('exposes the exhibits, palettes and the 37 routes eagerly', () => {
    expect(content.exhibits).toBe(EXHIBITS);
    expect(content.palettes.court.field).toMatch(/^#/);
    expect(content.routes()).toHaveLength(37);
    expect([...content.routes()]).toEqual(routes(EXHIBITS));
  });

  it('returns the same body and bar as the prerender renderer', async () => {
    const story = await loadStory('factor-research');
    expect(story).not.toBeNull();
    const expected = renderPage('/research/factor-research', EXHIBITS, new Map([['factor-research', story!]]));
    const page = await content.page('/research/factor-research');
    expect(page).toEqual(expected);
  });

  it('re-exports HALL_OF and ROOM_NAMES for the entry', async () => {
    expect(HALL_OF).toBe('Darian Wong');
    expect(ROOM_NAMES.research).toBe('Film Study');
    const front = await content.page('/');
    expect(front?.body).toContain(`<h1>${HALL_OF}</h1>`);
  });

  it('returns a page for every route and null for an unknown one', async () => {
    for (const route of content.routes()) expect(await content.page(route), route).not.toBeNull();
    expect(await content.page('/unknown')).toBeNull();
  });

  it('normalises trailing slashes and query strings', async () => {
    expect((await content.page('/work/'))?.route).toBe('/work');
    expect((await content.page('/work?x=1'))?.route).toBe('/work');
  });

  it('loads a story for every exhibit route', async () => {
    for (const e of EXHIBITS) expect(await loadStory(e.id), e.id).not.toBeNull();
    expect(await loadStory('no-such-exhibit')).toBeNull();
  });
});
