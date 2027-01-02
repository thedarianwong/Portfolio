// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { createBus } from '../../src/state/events';
import { createMachine } from '../../src/state/machine';
import { startRouter } from '../../src/state/router';
import { mountUi } from '../../src/ui/index';
import { JA_TITLES } from '../../src/ui/roomWords';
import type { Mode } from '../../src/types';
import { createFixtureContent, prerenderShell } from './fixtures';

// M6-B: the Japanese room titles, the Japanese word and icon on each room button, and the two switches' states.
const content = createFixtureContent();
const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
};
let stop: (() => void) | null = null;

async function setup(route: string, mode: Mode) {
  stop?.();
  window.history.replaceState({}, '', route);
  document.documentElement.removeAttribute('data-mode');
  document.documentElement.removeAttribute('data-phase');
  sessionStorage.clear();
  prerenderShell(route);
  const bus = createBus();
  const machine = createMachine({ content, mode, path: route, bus });
  const ui = mountUi({ bus, machine, content, mode });
  const router = startRouter({ machine, content });
  await flush();
  stop = () => {
    router();
    ui.destroy();
  };
  return { machine, ui };
}
beforeEach(() => {
  stop?.();
  stop = null;
  document.documentElement.removeAttribute('data-pop');
  document.documentElement.removeAttribute('data-walk');
});

const title = () => document.querySelector<HTMLElement>('.room-title');
const words = () => [title()?.querySelector('b')?.textContent, title()?.querySelector('span')?.textContent];

describe('the Japanese room title', () => {
  it('has the seven titles the mock approved', () => {
    expect(Object.fromEntries(Object.entries(JA_TITLES).map(([k, v]) => [k, `${v.main}/${v.sub}`]))).toEqual({
      court: '体育館/夕陽',
      projects: '殿堂/夕方',
      work: '部室/夕焼け',
      research: '作戦会議/日暮れ',
      education: '永久欠番/黄昏',
      personal: '自主練/夕映え',
      press: '記者会見/放課後',
    });
  });

  it.each([
    ['/court', '体育館', '夕陽'],
    ['/projects', '殿堂', '夕方'],
    ['/work', '部室', '夕焼け'],
    ['/research', '作戦会議', '日暮れ'],
    ['/education', '永久欠番', '黄昏'],
    ['/personal', '自主練', '夕映え'],
    ['/press', '記者会見', '放課後'],
  ])('%s at rest in motion mode shows %s and %s, decoratively', async (route, main, sub) => {
    await setup(route, 'motion');
    const el = title()!;
    expect(el.dataset['on']).toBe('true');
    expect(words()).toEqual([main, sub]);
    expect(el.getAttribute('lang')).toBe('ja');
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelector('a, button, [tabindex]')).toBeNull();
  });

  it('is not shown in simple mode', async () => {
    await setup('/work', 'simple');
    expect(title()?.dataset['on'] ?? 'false').toBe('false');
  });

  it('is not shown on the front door or during a walk-in', async () => {
    const rig = await setup('/', 'motion');
    expect(title()?.dataset['on'] ?? 'false').toBe('false');
    rig.machine.send({ type: 'PICK', room: 'projects' } as never);
    await flush();
    if (rig.machine.state().name === 'walkIn') expect(title()?.dataset['on'] ?? 'false').toBe('false');
  });

  it('follows the page: a link to another room changes the words, and the toggle to simple removes it', async () => {
    const rig = await setup('/work', 'motion');
    expect(words()[0]).toBe('部室');
    (document.querySelector('a[href="/research"]') as HTMLAnchorElement).click();
    await flush();
    expect(words()[0]).toBe('作戦会議');
    document.querySelector<HTMLElement>('.mode-toggle')?.click();
    await flush();
    expect(title()?.dataset['on']).toBe('false');
    expect(rig.ui.mode()).toBe('simple');
  });

  it('CSS: no pointer events, gone under a pop-up, the open phone menu, a walk-in and simple mode, and over no dock that would meet it', () => {
    const css = readFileSync('src/ui/hall.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const rule = (sel: string): string => css.slice(css.indexOf(`${sel} {`), css.indexOf('}', css.indexOf(`${sel} {`)));
    expect(rule('.room-title')).toMatch(/pointer-events:\s*none/);
    expect(rule('.room-title')).toMatch(/font-family:\s*var\(--font-ja\)/);
    const hide = css.slice(css.indexOf("html[data-mode='simple'] .room-title"));
    for (const on of ["html[data-mode='simple']", 'html[data-walk]', "html[data-pop='open']", 'nav.jumbotron[data-open]', "html[data-pop='dock']"]) {
      expect(hide, on).toContain(on);
    }
    expect(css).toMatch(/@media \(min-width: 1120px\) \{\s*html\[data-pop='dock'\] \.room-title\[data-on='true'\] \{\s*opacity:\s*1/);
    // It fades, it never pops: the hide rules change opacity and visibility with a transition, and none uses display.
    expect(rule('.room-title')).toMatch(/opacity:\s*0/);
    expect(rule('.room-title')).toMatch(/transition:/);
    expect(rule("html[data-walk] .room-title,\nhtml[data-pop='open'] .room-title,\nhtml[data-pop='dock'] .room-title,\nhtml:has(nav.jumbotron[data-open]) .room-title")).not.toMatch(/display/);
    expect(rule('.room-title span')).toMatch(/font-size:\s*18px/);
    expect(rule('.room-title')).toMatch(/align-items:\s*center/);
  });

  it('uses system fonts only for the Japanese (no download)', () => {
    const tokens = readFileSync('src/ui/tokens.css', 'utf8');
    const ja = /--font-ja:\s*([^;]*);/.exec(tokens)![1]!;
    expect(ja).toContain('Hiragino Mincho ProN');
    expect(ja).toContain('Yu Mincho');
    expect(ja).toContain('Noto Serif');
    expect(ja).toMatch(/serif$/);
    for (const f of ['hall.css', 'buttons.css', 'tokens.css']) expect(readFileSync(`src/ui/${f}`, 'utf8')).not.toMatch(/@font-face|url\(['"]?https?:/);
  });
});

describe('the six room buttons', () => {
  const ORDER = ['/projects', '/work', '/research', '/press', '/education', '/personal'];
  const doors = () => [...document.querySelectorAll<HTMLAnchorElement>('nav.jumbotron > a[data-room]')];

  it('are in the order Hall of Fame, Locker Room, Film Study, Press Conference, The Retirement, Shoot Around in the DOM, so Tab follows it', async () => {
    await setup('/court', 'motion');
    expect(doors().map((a) => a.getAttribute('href'))).toEqual(ORDER);
    expect(doors().map((a) => a.querySelector('.sign')?.textContent)).toEqual([
      'Hall of Fame',
      'Locker Room',
      'Film Study',
      'Press Conference',
      'The Retirement',
      'Shoot Around',
    ]);
  });

  it('never reorder by CSS: no `order` on a door', () => {
    for (const f of ['hall.css', 'buttons.css']) {
      const css = readFileSync(`src/ui/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      const doorRules = css.match(/[^{}]*a\[data-room[^{}]*\{[^}]*\}/g) ?? [];
      for (const r of doorRules) expect(r, f).not.toMatch(/\border:\s*-?\d/);
    }
  });

  it('carry an icon and a vertical Japanese word that no screen reader and no link name reads', async () => {
    await setup('/court', 'motion');
    const main: Record<string, string> = { projects: '殿堂', work: '部室', research: '作戦会議', press: '記者会見', education: '永久欠番', personal: '自主練' };
    for (const a of doors()) {
      const room = a.dataset['room']!;
      const ja = a.querySelector<HTMLElement>(':scope > .door-ja')!;
      expect(ja.textContent).toBe(main[room]);
      expect(ja.getAttribute('lang')).toBe('ja');
      expect(ja.getAttribute('aria-hidden')).toBe('true');
      const ic = a.querySelector<HTMLElement>(':scope > .door-ic')!;
      expect(ic.getAttribute('aria-hidden')).toBe('true');
      expect(ic.querySelector('svg')).not.toBeNull();
      // The name a screen reader builds: everything that is not aria-hidden.
      const name = [...a.childNodes]
        .filter((n) => !(n instanceof HTMLElement && n.getAttribute('aria-hidden') === 'true'))
        .map((n) => n.textContent)
        .join(' ');
      expect(name).not.toMatch(/[\u3000-\u9fff]/);
      expect(name).toContain(a.querySelector('.sign')!.textContent!);
    }
  });

  it('are decorated once, however often the bar is refreshed', async () => {
    await setup('/court', 'motion');
    (document.querySelector('a[href="/research"]') as HTMLAnchorElement).click();
    await flush();
    for (const a of doors()) {
      expect(a.querySelectorAll('.door-ic')).toHaveLength(1);
      expect(a.querySelectorAll('.door-ja')).toHaveLength(1);
    }
  });
});

describe('the Motion and Sound switches', () => {
  it('Motion: pressed and "On" in motion mode; after a click it is not pressed and says "Off"', async () => {
    await setup('/court', 'motion');
    const t = document.querySelector<HTMLButtonElement>('.mode-toggle')!;
    expect(t.getAttribute('aria-pressed')).toBe('true');
    expect(t.querySelector('.state')?.textContent).toBe('On');
    expect(t.querySelector('.state')?.getAttribute('aria-hidden')).toBe('true');
    t.click();
    await flush();
    const after = document.querySelector<HTMLButtonElement>('.mode-toggle')!;
    expect(after.getAttribute('aria-pressed')).toBe('false');
    expect(after.querySelector('.state')?.textContent).toBe('Off');
  });

  it('Sound: starts muted (not pressed, "Off"); a click turns it on (pressed, "On") and back', async () => {
    await setup('/court', 'motion');
    const s = document.querySelector<HTMLButtonElement>('.mute-toggle')!;
    expect(s.getAttribute('aria-pressed')).toBe('false');
    expect(s.querySelector('.state')?.textContent).toBe('Off');
    s.click();
    expect(s.getAttribute('aria-pressed')).toBe('true');
    expect(s.querySelector('.state')?.textContent).toBe('On');
    s.click();
    expect(s.getAttribute('aria-pressed')).toBe('false');
  });

  it('keep their word as the button name, with the state in aria-pressed, not in the name', async () => {
    await setup('/court', 'motion');
    expect(document.querySelector('.mode-toggle > span:not(.state)')?.textContent).toBe('Motion');
    expect(document.querySelector('.mute-toggle > span:not(.state)')?.textContent).toBe('Sound');
  });
});
