import { describe, expect, it } from 'vitest';
import type { Exhibit } from '../types';
import { EXHIBITS } from './exhibits';
import { factLabels, notFoundPage, pageDescription, pageTitle, renderPage, renderStory, escapeHtml } from './pages';
import { routes } from './routes';
import { HALL_OF, ROOM_IDS, ROOM_NAMES, SITE_NAME, STATUSES } from './schema';

const stories = new Map<string, string>(EXHIBITS.map((e) => [e.id, `# ${e.title}\n\nA story for ${e.id}.\n`]));

function render(route: string, list: readonly Exhibit[] = EXHIBITS, map = stories) {
  const page = renderPage(route, list, map);
  if (!page) throw new Error(`no page for ${route}`);
  return page;
}

function exhibitRoute(e: Exhibit): string {
  return `/${e.room}/${e.id}`;
}

function exhibit(over: Partial<Exhibit> = {}): Exhibit {
  return {
    id: 'fixture-study',
    room: 'research',
    year: '2026',
    title: 'Fixture <b>study</b> & "more"',
    status: 'Study',
    oneLine: "One line with 'quotes' & <tags>.",
    links: {},
    seeAlso: [],
    highlights: [],
    ...over,
  };
}

describe('routes', () => {
  it('lists 37 routes for the real content, with no duplicates', () => {
    const list = routes(EXHIBITS);
    expect(list).toHaveLength(37);
    expect(new Set(list).size).toBe(37);
    expect(list).toContain('/projects/real-consumers');
  });
});

describe('renderPage', () => {
  it('returns a page for every route and null for unknown ones', () => {
    for (const route of routes(EXHIBITS)) expect(renderPage(route, EXHIBITS, stories), route).not.toBeNull();
    expect(renderPage('/nope', EXHIBITS, stories)).toBeNull();
    expect(renderPage('/work/', EXHIBITS, stories)?.route).toBe('/work');
  });

  it('gives every page exactly one h1', () => {
    for (const route of routes(EXHIBITS)) {
      expect(render(route).body.match(/<h1[\s>]/g)?.length ?? 0, route).toBe(1);
    }
  });

  it('puts Back to court in the bar on every page except / and /court', () => {
    for (const route of routes(EXHIBITS)) {
      const hasBack = render(route).bar.includes('class="back-to-court"');
      expect(hasBack, route).toBe(route !== '/' && route !== '/court');
    }
  });

  it('lists the six jumbotron links in ROOM_IDS order with the shoot-around sign', () => {
    const bar = render('/court').bar;
    const hrefs = [...bar.matchAll(/<a href="(\/[a-z]+)" data-room="([a-z]+)"/g)].map((m) => m[2]);
    expect(hrefs).toEqual([...ROOM_IDS]);
    expect(bar).toContain('<span class="sign">Shoot Around</span><span class="meaning">Personal Interests</span>');
  });

  it('marks exactly one jumbotron link as current on room and category pages', () => {
    for (const route of routes(EXHIBITS)) {
      const current = (render(route).bar.match(/aria-current="/g) ?? []).length;
      if (route === '/' || route === '/court') expect(current, route).toBe(0);
      else expect(current, route).toBe(1);
    }
    expect(render('/work').bar).toContain('href="/work" data-room="work" aria-current="page"');
    expect(render('/projects/data').bar).toContain('href="/projects" data-room="projects" aria-current="location"');
    expect(render('/research/factor-research').bar).toContain('href="/research" data-room="research" aria-current="location"');
  });

  it('uses the room as the body room, court for the front door and court', () => {
    expect(render('/').room).toBe('court');
    expect(render('/court').room).toBe('court');
    expect(render('/projects/software').room).toBe('projects');
    expect(render('/research/factor-research').room).toBe('research');
  });

  it('shows only chips from the status list, with data-status equal to the text', () => {
    for (const route of routes(EXHIBITS)) {
      for (const m of render(route).body.matchAll(/<span class="chip" data-status="([^"]*)">([^<]*)<\/span>/g)) {
        expect(m[1], route).toBe(m[2]);
        expect(STATUSES as readonly string[], route).toContain(m[1]);
      }
    }
  });

  it('renders the exhibit fields in ADR-002 order', () => {
    const body = render('/research/factor-research').body;
    const markers = ['<h1>', 'class="one-line"', '<dl class="facts"', 'class="links"', 'class="story"', 'class="see-also"'];
    const found = markers.map((s) => body.indexOf(s)).filter((i) => i >= 0);
    expect(found.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < found.length; i++) expect(found[i], String(i)).toBeGreaterThan(found[i - 1] ?? -1);
    expect(body).toContain('<span class="chip" data-status="Live">Live</span>');
  });

  it('shows the painted words and the status chip inside the status fact', () => {
    const plain = render('/education/maktab-duli').body;
    expect(plain).not.toContain('data-fact="role"');
    expect(plain).toContain('<p class="painted">MD 18</p>');
    expect(plain).toContain(
      '<div data-fact="status"><dt>Status</dt><dd><span class="chip" data-status="Graduated">Graduated</span></dd></div>',
    );
  });

  it('labels the role Title in work, Studied in education and My role elsewhere', () => {
    expect(factLabels('work').role).toBe('Title');
    expect(factLabels('education').role).toBe('Studied');
    for (const room of ['projects', 'research', 'personal', 'press'] as const) {
      expect(factLabels(room).role, room).toBe('My role');
    }
    const siu = render('/education/simon-fraser-university').body;
    expect(siu).toContain('<div data-fact="role"><dt>Studied</dt><dd>BSc Math and Computing Science</dd></div>');
    expect(siu).not.toContain('<dt>My role</dt>');
  });

  it('shows the role as My role, with escaping, when present', () => {
    const list = [exhibit({ role: 'Lead <A>' })];
    const withRole = render('/research/fixture-study', list, new Map([['fixture-study', '# X\n\nStory.\n']])).body;
    expect(withRole).toContain('<div data-fact="role"><dt>My role</dt><dd>Lead &lt;A&gt;</dd></div>');
    expect(withRole).not.toContain('class="role"');
    expect(withRole).not.toContain('class="org"');
  });

  it('uses the facts list on every exhibit page and drops the old year, role and org paragraphs', () => {
    for (const e of EXHIBITS) {
      const body = render(exhibitRoute(e)).body;
      expect(body, e.id).not.toMatch(/class="(year|role|org)"/);
    }
  });

  it('labels the locker room facts Dates and Title, and fills Kind from the frame name', () => {
    const bci = render('/work/bci').body;
    expect(bci).toContain('<div data-fact="year"><dt>Dates</dt><dd>Sep 2026 - Present</dd></div>');
    expect(bci).toContain('<div data-fact="role"><dt>Title</dt><dd>Data and Analytics Engineer</dd></div>');
    const uqs = render('/projects/unified-quant-system').body;
    expect(uqs).toContain('<div data-fact="kind"><dt>Kind</dt><dd>Data</dd></div>');
    expect(uqs).toContain('<div data-fact="year"><dt>Year</dt><dd>2026</dd></div>');
  });

  it('leaves out every fact that has no value, and never prints a placeholder fact', () => {
    const basketball = render('/personal/basketball').body;
    expect(basketball).not.toContain('<dl class="facts"');
    expect(basketball).not.toContain('data-fact=');
    const maktab = render('/education/maktab-duli').body;
    expect(maktab).not.toContain('data-fact="built-with"');
    expect(maktab).not.toContain('data-fact="result"');
    for (const route of routes(EXHIBITS)) {
      const body = render(route).body;
      expect(body, route).not.toMatch(/<dd>\[PLACEHOLDER\]/);
      expect(body, route).not.toMatch(/To be added/i);
    }
  });

  it('shows Built with and Result when the exhibit has them, escaped, and never empty ones', () => {
    const list = [exhibit({ builtWith: 'React & <Vite>', result: 'Shipped to 3 users' })];
    const body = render('/research/fixture-study', list, new Map([['fixture-study', '# X\n\nStory.\n']])).body;
    expect(body).toContain('<div data-fact="built-with"><dt>Built with</dt><dd>React &amp; &lt;Vite&gt;</dd></div>');
    expect(body).toContain('<div data-fact="result"><dt>Result</dt><dd>Shipped to 3 users</dd></div>');
    const blank = render(
      '/research/fixture-study',
      [exhibit({ builtWith: '   ', result: '' })],
      new Map([['fixture-study', '# X\n\nStory.\n']]),
    ).body;
    expect(blank).not.toContain('data-fact="built-with"');
    expect(blank).not.toContain('data-fact="result"');
  });

  it('never shows the old site or room name "Walk of Fame" in any built page', () => {
    for (const route of routes(EXHIBITS)) {
      const page = render(route);
      expect(`${page.title} ${page.bar} ${page.body}`, route).not.toMatch(/Walk of Fame/i);
    }
  });

  it('allows only https and mailto links', () => {
    expect(() =>
      render('/research/bad', [exhibit({ id: 'bad', links: { demo: 'javascript:alert(1)' } })], new Map([['bad', '# X\n']])),
    ).toThrow('https:// or mailto:');
    expect(() =>
      render('/research/bad', [exhibit({ id: 'bad', links: { repo: 'http://example.com' } })], new Map([['bad', '# X\n']])),
    ).toThrow('https:// or mailto:');
  });

  it('rejects unsafe links written in story markdown', () => {
    const list = [exhibit({ id: 'story' })];
    expect(() => render('/research/story', list, new Map([['story', '# X\n\n[a](http://example.com)\n']]))).toThrow(
      'story link must start with https:// or mailto:',
    );
    expect(() => render('/research/story', list, new Map([['story', '# X\n\n[b](javascript:alert(1))\n']]))).toThrow(
      'story link',
    );
    const ok = render('/research/story', list, new Map([['story', '# X\n\n[c](https://example.com)\n']]));
    expect(ok.body).toContain('href="https://example.com"');
  });

  it('escapes every text value', () => {
    const list = [exhibit()];
    const page = render('/research/fixture-study', list, new Map([['fixture-study', '# X\n\nStory.\n']]));
    expect(page.body).toContain('<h1>Fixture &lt;b&gt;study&lt;/b&gt; &amp; &quot;more&quot;</h1>');
    expect(page.body).toContain('One line with &#39;quotes&#39; &amp; &lt;tags&gt;.');
    expect(page.body).not.toContain('<b>study</b>');
  });

  it('writes the press wall words as HTML before the question, and keeps the question block as it was', () => {
    const body = render('/press').body;
    expect(body).toContain('<p class="painted">Darian Wong, MyCareer</p>');
    expect(body.indexOf('class="painted"')).toBeLessThan(body.indexOf('<section class="press-question">'));
    expect(body.match(/class="painted"/g)?.length ?? 0).toBe(1);
    expect(body.match(/<h1[\s>]/g)?.length ?? 0).toBe(1);
  });

  it('shows the placeholder on empty rooms and categories', () => {
    expect(render('/projects/real-consumers').body).toContain('<p class="empty">[PLACEHOLDER]');
    expect(render('/press').body).toContain('<a href="mailto:thedarianwong@gmail.com">Email me</a>');
  });

  it('uses the full title text, with the front door exact', () => {
    expect(render('/').title).toBe('MyCareer');
    expect(render('/research').title).toBe('Film Study | MyCareer');
    expect(pageTitle('/court', 'Court')).toBe('Court | MyCareer');
  });

  it('a fixture exhibit with a story gets a page and appears in routes()', () => {
    const list = [...EXHIBITS, exhibit()];
    expect(routes(list)).toContain('/research/fixture-study');
    const page = render('/research/fixture-study', list, new Map([['fixture-study', '# Fixture\n\nA story.\n']]));
    expect(page.body).toContain('A story.');
  });

  it('renders see-also links to the target exhibits', () => {
    const a = exhibit({ id: 'alpha-one', seeAlso: ['beta-two'] });
    const b = exhibit({ id: 'beta-two', seeAlso: ['alpha-one'], title: 'Beta' });
    const page = render('/research/alpha-one', [a, b], new Map([['alpha-one', '# A\n']]));
    expect(page.body).toContain('<section class="see-also"><h2>See also</h2><ul><li><a href="/research/beta-two">Beta</a></li></ul></section>');
  });
});

describe('the name on the front door and the court', () => {
  it('HALL_OF is the name and ROOM_NAMES keeps the room names', () => {
    expect(HALL_OF).toBe('Darian Wong');
    expect(ROOM_NAMES.projects).toBe('Hall of Fame');
    expect(SITE_NAME).toBe('MyCareer');
  });

  it('shows the name as the only h1 with MyCareer under it, on / and /court', () => {
    for (const route of ['/', '/court']) {
      const body = render(route).body;
      expect(body, route).toContain(`<h1>${HALL_OF}</h1>`);
      expect(body, route).toContain('<p class="hall-of">MyCareer</p>');
      expect(body.match(/<h1[\s>]/g)?.length ?? 0, route).toBe(1);
    }
  });

  it('keeps the page titles: front door exactly MyCareer, court suffixed', () => {
    expect(render('/').title).toBe('MyCareer');
    expect(render('/court').title).toBe('Court | MyCareer');
  });
});

describe('pageDescription and the 404 page', () => {
  it('gives every route a description with no placeholder, and the front door names the site', () => {
    for (const route of routes(EXHIBITS)) {
      const text = pageDescription(route, EXHIBITS);
      expect(text, route).not.toBe('');
      expect(text, route).not.toContain('PLACEHOLDER');
      expect(text, route).not.toMatch(/To be added/i);
    }
    expect(pageDescription('/', EXHIBITS)).toContain('Darian Wong');
    expect(pageDescription('/work', EXHIBITS)).toBe('Locker Room: Work and Leadership, in MyCareer.');
  });

  it('describes an exhibit from its title, year and status, never its one-line placeholder', () => {
    expect(pageDescription('/research/factor-research', EXHIBITS)).toBe('Factor Research (2026), Live. Film Study in MyCareer.');
    expect(pageDescription('/projects/data', EXHIBITS)).toBe('Data projects, in MyCareer.');
    expect(pageDescription('/personal/basketball', EXHIBITS)).toBe('Basketball. Shoot Around in MyCareer.');
  });

  it('refuses a description that would hold a placeholder', () => {
    expect(() => pageDescription('/research/x', [exhibit({ id: 'x', title: '[PLACEHOLDER]' })])).toThrow('placeholder');
  });

  it('builds the 404 page with the court and the six rooms, and no route of its own', () => {
    const page = notFoundPage();
    expect(page.title).toBe('Page not found | MyCareer');
    expect(page.body.match(/<h1[\s>]/g)?.length ?? 0).toBe(1);
    expect(page.body).toContain('href="/court"');
    expect(routes(EXHIBITS)).not.toContain(page.route);
  });
});

describe('renderStory and escapeHtml', () => {
  it('drops the leading h1 and moves other headings down one level', () => {
    const html = renderStory('# Title\n\n## Part\n\nText.\n');
    expect(html).not.toContain('<h1');
    expect(html).toContain('<h2');
    expect(html).toContain('Part</h2>');
  });

  it('escapeHtml escapes the five special characters', () => {
    expect(escapeHtml(`&<>"'`)).toBe('&amp;&lt;&gt;&quot;&#39;');
  });
});
