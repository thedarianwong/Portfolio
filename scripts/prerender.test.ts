import { existsSync } from 'node:fs';
import { cp, mkdtemp, readFile, readdir, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EXHIBITS } from '../src/data/exhibits';
import { STATUSES, PLACEHOLDER } from '../src/data/schema';
import type { Exhibit, PageHtml } from '../src/types';
import { escapeHtml, fillShell, notFoundHtml, outputDir, pageTitle, renderSite } from './prerender';
import { renderPage } from '../src/data/pages';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const shell = await readFile(join(root, 'index.html'), 'utf8');

let tmp: string;
let contentDir: string;

beforeEach(async () => {
  tmp = await mkdtemp(join(tmpdir(), 'prerender-test-'));
  contentDir = join(tmp, 'content');
  await cp(join(root, 'content'), contentDir, { recursive: true });
});

afterEach(async () => {
  await rm(tmp, { recursive: true, force: true });
});

async function listFiles(dir: string, base = dir): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listFiles(full, base)));
    else out.push(full.slice(base.length + 1));
  }
  return out.sort();
}

function page(over: Partial<PageHtml> = {}): PageHtml {
  return { route: '/court', title: 'Court', room: 'court', bar: '', body: '<h1>Court</h1>', ...over };
}

function fixture(over: Partial<Exhibit> = {}): Exhibit {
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

describe('renderSite', () => {
  it('writes 37 route pages for the real content', async () => {
    const outDir = join(tmp, 'dist');
    const routes = await renderSite({ shell, exhibits: EXHIBITS, contentDir, outDir });
    expect(routes).toHaveLength(37);
    expect(routes).toContain('/');
    expect(routes).toContain('/projects/real-consumers');
    expect(routes).toContain('/research/factor-research');
    const files = await listFiles(outDir);
    expect(files).toContain('index.html');
    expect(files).toContain('research/factor-research/index.html');
  });

  it('gives every page exactly one h1 and no script beyond the shell script', async () => {
    const outDir = join(tmp, 'dist');
    const routes = await renderSite({ shell, exhibits: EXHIBITS, contentDir, outDir });
    const shellScripts = shell.match(/<script\b/g)?.length ?? 0;
    for (const route of routes) {
      const file = route === '/' ? join(outDir, 'index.html') : join(outDir, route, 'index.html');
      const html = await readFile(file, 'utf8');
      expect(html.match(/<h1[\s>]/g)?.length ?? 0, route).toBe(1);
      expect(html.match(/<script\b/g)?.length ?? 0, route).toBe(shellScripts);
    }
  });

  it('writes the name as the h1 on the front door and the court', async () => {
    const outDir = join(tmp, 'dist');
    await renderSite({ shell, exhibits: EXHIBITS, contentDir, outDir });
    for (const file of [join(outDir, 'index.html'), join(outDir, 'court', 'index.html')]) {
      const html = await readFile(file, 'utf8');
      expect(html).toContain('<h1>Darian Wong</h1>');
    }
    expect(await readFile(join(outDir, 'index.html'), 'utf8')).toContain('<title>MyCareer</title>');
  });

  it('gives every page exactly one description, with the og tags, and no placeholder in any of them', async () => {
    const outDir = join(tmp, 'dist');
    const routes = await renderSite({ shell, exhibits: EXHIBITS, contentDir, outDir });
    for (const route of routes) {
      const file = route === '/' ? join(outDir, 'index.html') : join(outDir, route, 'index.html');
      const html = await readFile(file, 'utf8');
      expect(html.match(/<meta name="description"/g)?.length ?? 0, route).toBe(1);
      expect(html, route).toContain('<meta property="og:type" content="website">');
      expect(html, route).toContain('<meta property="og:site_name" content="MyCareer">');
      expect(html, route).toMatch(/<meta property="og:title" content="[^"]+">/);
      expect(html, route).not.toMatch(/og:url|og:image/);
      const descriptions = [...html.matchAll(/<meta (?:name="description"|property="og:description") content="([^"]*)">/g)];
      expect(descriptions, route).toHaveLength(2);
      for (const m of descriptions) {
        expect(m[1], route).not.toContain('PLACEHOLDER');
        expect(m[1], route).not.toMatch(/To be added/i);
      }
    }
  });

  it('writes 404.html as a static page: no app start, absolute assets, the simple mode, and the links', async () => {
    const outDir = join(tmp, 'dist');
    await renderSite({ shell: shell.replace('</head>', '<link rel="modulepreload" href="/assets/x.js">\n  </head>') .replace('<body>', '<body>\n    <script type="module" crossorigin src="/assets/index-abc.js"></script>'), exhibits: EXHIBITS, contentDir, outDir });
    const html = await readFile(join(outDir, '404.html'), 'utf8');
    expect(html).toContain('<title>Page not found | MyCareer</title>');
    expect(html).toContain('<h1>Page not found</h1>');
    expect(html).toContain('<html lang="en" data-mode="simple">');
    expect(html).not.toMatch(/<script type="module"/);
    expect(html).not.toContain('modulepreload');
    expect(html).not.toContain('/src/main.ts');
    expect(html).not.toContain('/assets/index-abc.js');
    expect(html.match(/<script\b/g)?.length ?? 0).toBe(0);
    expect(html).not.toMatch(/(href|src)="\.\.?\//);
    expect(html).toContain('href="/favicon.svg"');
    expect(html).toContain('href="/court"');
    for (const room of ['/projects', '/work', '/research', '/education', '/personal', '/press']) {
      expect(html, room).toContain(`href="${room}"`);
    }
    expect(html.match(/<meta name="description"/g)?.length ?? 0).toBe(1);
    expect(html).toContain('content="Page not found in MyCareer."');
  });

  it('keeps 404.html out of the route list and writes it beside the 37 pages', async () => {
    const outDir = join(tmp, 'dist');
    const routes = await renderSite({ shell, exhibits: EXHIBITS, contentDir, outDir });
    expect(routes).toHaveLength(37);
    expect(routes).not.toContain('/404');
    expect((await listFiles(outDir))).toContain('404.html');
  });

  it('shows only chips from the status list', async () => {
    const outDir = join(tmp, 'dist');
    const routes = await renderSite({ shell, exhibits: EXHIBITS, contentDir, outDir });
    for (const route of routes) {
      const file = route === '/' ? join(outDir, 'index.html') : join(outDir, route, 'index.html');
      const html = await readFile(file, 'utf8');
      for (const m of html.matchAll(/<span class="chip"[^>]*>([^<]*)<\/span>/g)) {
        expect(STATUSES as readonly string[], route).toContain(m[1]);
      }
    }
  });

  it('shows the exhibit fields and see-also links on an exhibit page', async () => {
    const outDir = join(tmp, 'dist');
    await renderSite({ shell, exhibits: EXHIBITS, contentDir, outDir });
    const html = await readFile(join(outDir, 'research', 'factor-research', 'index.html'), 'utf8');
    expect(html).toContain('<h1>Factor Research</h1>');
    expect(html).toContain('2026');
    expect(html).toContain('<span class="chip" data-status="Live">Live</span>');
    expect(html).not.toContain('Four-factor');
    expect(html).toContain(PLACEHOLDER);
    expect(html).toContain('href="/projects/unified-quant-system"');
    expect(html).toContain('<h2>Story</h2>');
    expect(html).toContain(PLACEHOLDER);
  });

  it('writes no Walk of Fame and no placeholder fact in any built page', async () => {
    const outDir = join(tmp, 'dist');
    const routes = await renderSite({ shell, exhibits: EXHIBITS, contentDir, outDir });
    for (const route of routes) {
      const file = route === '/' ? join(outDir, 'index.html') : join(outDir, route, 'index.html');
      const html = await readFile(file, 'utf8');
      expect(html, route).not.toMatch(/Walk of Fame/i);
      expect(html, route).not.toMatch(/<dd>\[PLACEHOLDER\]/);
      expect(html, route).not.toMatch(/To be added/i);
    }
  });

  it('renders the facts list with the approved labels on a project page', async () => {
    const outDir = join(tmp, 'dist');
    await renderSite({ shell, exhibits: EXHIBITS, contentDir, outDir });
    const html = await readFile(join(outDir, 'projects', 'unified-quant-system', 'index.html'), 'utf8');
    expect(html).toContain('<h1>Unified Quant System</h1>');
    expect(html).toContain('<dl class="facts">');
    expect(html).toContain('<div data-fact="kind"><dt>Kind</dt><dd>Data</dd></div>');
    expect(html).not.toContain('class="year"');
  });

  it('renders the painted words on the education exhibit page and drops the removed pages', async () => {
    const outDir = join(tmp, 'dist');
    await renderSite({ shell, exhibits: EXHIBITS, contentDir, outDir });
    const html = await readFile(join(outDir, 'education', 'simon-fraser-university', 'index.html'), 'utf8');
    expect(html).toContain('<p class="painted">SFU 26</p>');
    await expect(readFile(join(outDir, 'education', 'rookie-jersey', 'index.html'), 'utf8')).rejects.toThrow();
  });

  it('shows the placeholder on empty rooms and categories, and the honest contact line on press', async () => {
    const outDir = join(tmp, 'dist');
    await renderSite({ shell, exhibits: EXHIBITS, contentDir, outDir });
    const realConsumers = await readFile(join(outDir, 'projects', 'real-consumers', 'index.html'), 'utf8');
    expect(realConsumers).toContain(PLACEHOLDER);
    const press = await readFile(join(outDir, 'press', 'index.html'), 'utf8');
    expect(press).toContain('<section class="press-question"><h2>How can people reach you?</h2>');
    expect(press).toContain('href="mailto:thedarianwong@gmail.com"');
  });

  it('escapes every text value', async () => {
    const outDir = join(tmp, 'dist');
    await renderSite({ shell, exhibits: [fixture()], contentDir: await fixtureContent(['fixture-study']), outDir });
    const html = await readFile(join(outDir, 'research', 'fixture-study', 'index.html'), 'utf8');
    expect(html).toContain('<h1>Fixture &lt;b&gt;study&lt;/b&gt; &amp; &quot;more&quot;</h1>');
    expect(html).toContain('One line with &#39;quotes&#39; &amp; &lt;tags&gt;.');
    expect(html).not.toContain('<b>study</b>');
  });

  it('notFoundHtml keeps the shell head and body and drops only the app script and preloads', () => {
    const built = '<html lang="en"><head><script>var a=1;</script><link rel="modulepreload" href="/assets/a.js"><title>x</title></head><body><script type="module" src="/assets/i.js"></script><header id="hall-bar"></header><main id="simple" tabindex="-1"></main></body></html>';
    const html = notFoundHtml(built);
    expect(html).not.toContain('<script');
    expect(html).not.toContain('modulepreload');
    expect(html).toContain('<html lang="en" data-mode="simple">');
    expect(html).toContain('<main id="simple" tabindex="-1" data-route="/404" data-room="court">');
  });

  it('sets the front door title to exactly "MyCareer" and suffixes other pages', () => {
    expect(pageTitle('/', 'Hall of Fame')).toBe('MyCareer');
    expect(pageTitle('/court', 'Court')).toBe('Court | MyCareer');
    const html = fillShell(shell, page({ route: '/', title: 'MyCareer', body: '<h1>Darian Wong</h1>' }));
    expect(html).toContain('<title>MyCareer</title>');
    const court = fillShell(shell, page({ route: '/court', title: 'Court | MyCareer', body: '<h1>Court</h1>' }));
    expect(court).toContain('<title>Court | MyCareer</title>');
  });

  it('reads the output folder from HALL_OUT_DIR, defaulting to dist', () => {
    expect(outputDir(root, {})).toBe(join(root, 'dist'));
    expect(outputDir(root, { HALL_OUT_DIR: 'dist-e2e' })).toBe(join(root, 'dist-e2e'));
  });

  it('keeps $ patterns in authored text literal', () => {
    const html = fillShell(shell, page({ route: '/court', title: 'Cost $& test | MyCareer', body: '<p>$& $` $\'</p>' }));
    expect(html).toContain('<title>Cost $&amp; test | MyCareer</title>');
    expect(html).toContain("<p>$& $` $'</p>");
  });

  it('looks up see-also targets in the exhibits it was given', async () => {
    const a = fixture({ id: 'alpha-one', room: 'research', status: 'Study', seeAlso: ['beta-two'] });
    const b = fixture({ id: 'beta-two', room: 'research', status: 'Study', seeAlso: ['alpha-one'] });
    const dir = await fixtureContent(['alpha-one', 'beta-two']);
    const outDir = join(tmp, 'dist-see');
    await renderSite({ shell, exhibits: [a, b], contentDir: dir, outDir });
    const html = await readFile(join(outDir, 'research', 'alpha-one', 'index.html'), 'utf8');
    expect(html).toContain('href="/research/beta-two"');
    expect(html).toContain('>Fixture &lt;b&gt;study&lt;/b&gt; &amp; &quot;more&quot;</a>');
  });

  it('rejects authored markdown with script tags or javascript: links', async () => {
    const dir = await fixtureContent(['fixture-study']);
    await writeFile(join(dir, 'fixture-study.md'), '# X\n\n<SCRIPT>alert(1)</SCRIPT>\n', 'utf8');
    await expect(renderSite({ shell, exhibits: [fixture()], contentDir: dir, outDir: join(tmp, 'd1') })).rejects.toThrow('script');
    await writeFile(join(dir, 'fixture-study.md'), '# X\n\n[go](JavaScript:alert(1))\n', 'utf8');
    await expect(renderSite({ shell, exhibits: [fixture()], contentDir: dir, outDir: join(tmp, 'd2') })).rejects.toThrow('javascript:');
  });

  it('escapeHtml escapes the five special characters', () => {
    expect(escapeHtml(`&<>"'`)).toBe('&amp;&lt;&gt;&quot;&#39;');
  });

  it('writes a fixture exhibit and story with no other change', async () => {
    const outDir = join(tmp, 'dist');
    await renderSite({ shell, exhibits: EXHIBITS, contentDir, outDir });
    const before = await listFiles(outDir);
    const unchanged = new Map<string, string>();
    for (const f of before) unchanged.set(f, await readFile(join(outDir, f), 'utf8'));

    await writeFile(join(contentDir, 'fixture-study.md'), '# Fixture\n\nA story.\n', 'utf8');
    await renderSite({ shell, exhibits: [...EXHIBITS, fixture()], contentDir, outDir });

    const after = await listFiles(outDir);
    expect(after.filter((f) => !before.includes(f))).toEqual(['research/fixture-study/index.html']);
    const changed: string[] = [];
    for (const [f, text] of unchanged) {
      if (f === 'research/index.html') continue;
      if ((await readFile(join(outDir, f), 'utf8')) !== text) changed.push(f);
    }
    expect(changed).toEqual([]);
  });

  it('fails when an exhibit has no story file', async () => {
    await rm(join(contentDir, 'bci.md'));
    await expect(renderSite({ shell, exhibits: EXHIBITS, contentDir, outDir: join(tmp, 'dist') })).rejects.toThrow(
      'missing content/bci.md',
    );
  });

  it('fails when a story file has no exhibit', async () => {
    await writeFile(join(contentDir, 'orphan.md'), '# Orphan\n', 'utf8');
    await expect(renderSite({ shell, exhibits: EXHIBITS, contentDir, outDir: join(tmp, 'dist') })).rejects.toThrow(
      'content/orphan.md has no exhibit',
    );
  });

  it('fails when the shell has no simple-mode main', async () => {
    await expect(
      renderSite({ shell: '<html></html>', exhibits: EXHIBITS, contentDir, outDir: join(tmp, 'dist') }),
    ).rejects.toThrow('no <main id="simple">');
  });

  it('fails on invalid exhibits before writing anything', async () => {
    const outDir = join(tmp, 'dist');
    await expect(
      renderSite({ shell, exhibits: [fixture({ room: 'work', wall: 'work', status: 'Live' })], contentDir, outDir }),
    ).rejects.toThrow('is not used in room "work"');
    expect(existsSync(join(outDir, 'index.html'))).toBe(false);
  });
});

async function fixtureContent(ids: string[]): Promise<string> {
  const dir = join(tmp, 'fixture-content');
  await mkdir(dir, { recursive: true });
  for (const id of ids) await writeFile(join(dir, `${id}.md`), '# Fixture\n\nA story.\n', 'utf8');
  return dir;
}

describe('fillShell markup', () => {
  it('keeps attributes already on main (tabindex) and sets data-route and data-room', () => {
    const tabbed = shell.replace('<main id="simple">', '<main id="simple" tabindex="-1">');
    const html = fillShell(tabbed, page({ route: '/work', room: 'work', title: 'Locker Room | MyCareer', body: '<h1>Locker Room</h1>' }));
    expect(html).toContain('<main id="simple" tabindex="-1" data-route="/work" data-room="work">');
    expect(html.match(/<main\b/g)?.length ?? 0).toBe(1);
  });

  it('fills the hall bar and the body room attributes from the palette', () => {
    const html = fillShell(shell, page({ route: '/research', room: 'research', bar: '<nav class="jumbotron"></nav>' }));
    expect(html).toContain('<header id="hall-bar">\n<nav class="jumbotron"></nav>\n</header>');
    expect(html).toMatch(/<body data-room="research" style="--room-field:#[0-9A-Fa-f]{6};--room-accent:#[0-9A-Fa-f]{6}">/);
  });

  it('throws when the hall bar or the simple-mode main is missing', () => {
    expect(() => fillShell(shell.replace('<header id="hall-bar"></header>', ''), page())).toThrow('shell has no <header id="hall-bar">');
    expect(() => fillShell(shell.replace(/<main id="simple"[\s\S]*?<\/main>/, ''), page())).toThrow('no <main id="simple">');
    expect(() => fillShell(shell.replace(/<title>[\s\S]*?<\/title>/, ''), page())).toThrow('shell has no <title>');
  });

  it('renders the same page HTML the app gets from renderPage', async () => {
    const outDir = join(tmp, 'dist');
    await renderSite({ shell, exhibits: EXHIBITS, contentDir, outDir });
    const built = renderPage('/research/factor-research', EXHIBITS, new Map([['factor-research', await readFile(join(contentDir, 'factor-research.md'), 'utf8')]]));
    expect(built).not.toBeNull();
    const html = await readFile(join(outDir, 'research', 'factor-research', 'index.html'), 'utf8');
    expect(html).toContain(built!.body);
    expect(html).toContain(built!.bar);
  });
});
