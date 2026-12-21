// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STATUSES } from '../../src/data/schema';
import { CHIP_GROUP, enhanceChips } from '../../src/ui/chips';

describe('chips (FR-15)', () => {
  it('has a group for every status on the list and nothing else', () => {
    expect(Object.keys(CHIP_GROUP).sort()).toEqual([...STATUSES].sort());
  });

  it('matches the ADR-002 groups', () => {
    expect(CHIP_GROUP.Live).toBe('now');
    expect(CHIP_GROUP.Current).toBe('now');
    expect(CHIP_GROUP.Planning).toBe('notYet');
    expect(CHIP_GROUP.Graduated).toBe('done');
  });

  it('stamps a group and removes a chip whose status is not on the list', () => {
    document.body.innerHTML =
      '<span class="chip" data-status="Live">Live</span><span class="chip" data-status="Legendary">Legendary</span>';
    enhanceChips(document.body);
    const chips = document.querySelectorAll<HTMLElement>('.chip');
    expect(chips).toHaveLength(1);
    expect(chips[0]?.dataset['group']).toBe('now');
  });

  it('hall.css has a selector for every status, in its own group block', () => {
    const css = readFileSync('src/ui/hall.css', 'utf8');
    for (const status of STATUSES) {
      const selector = `.chip[data-status='${status}']`;
      expect(css, status).toContain(selector);
      const at = css.indexOf(selector);
      const block = css.slice(css.lastIndexOf('}', at) + 1, css.indexOf('{', at));
      const group = CHIP_GROUP[status];
      const siblings = Object.entries(CHIP_GROUP).filter(([, g]) => g === group).map(([s]) => s);
      for (const s of siblings) expect(block, `${status} block lists ${s}`).toContain(`'${s}'`);
    }
  });

  it('no other TypeScript file in src/ui names a status', () => {
    const files = ['index', 'jumbotron', 'panel', 'simple', 'skip', 'toggles'];
    for (const file of files) {
      const text = readFileSync(`src/ui/${file}.ts`, 'utf8');
      for (const status of STATUSES) expect(text, `${file}.ts mentions ${status}`).not.toMatch(new RegExp(`['"]${status}['"]`));
    }
  });
});
