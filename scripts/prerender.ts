// Writes static HTML for every route (FR-6, FR-18). Runs after `vite build`: it reads dist/index.html as the
// shell, fills the shell from the same renderer the app uses (src/data/pages.ts), and writes
// dist/<route>/index.html. This file only does file I/O and the shell fill.
import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { EXHIBITS } from '../src/data/exhibits';
import { PALETTES } from '../src/data/palettes';
import { escapeHtml, notFoundPage, pageDescription, renderPage } from '../src/data/pages';
import { routes } from '../src/data/routes';
import { SITE_NAME, validateExhibits } from '../src/data/schema';
import type { Exhibit, PageHtml } from '../src/types';

export { escapeHtml, pageTitle } from '../src/data/pages';

export interface SiteInput {
  /** Contents of the built shell (dist/index.html). */
  shell: string;
  exhibits: readonly Exhibit[];
  /** Folder holding <id>.md for every exhibit. */
  contentDir: string;
  /** Output root (dist). Routes are written under it; '/' overwrites the shell. */
  outDir: string;
}

/** Replaces the first match of `pattern` with `make(match)`, or throws naming the missing element. */
function swap(html: string, pattern: RegExp, make: (m: RegExpMatchArray) => string, what: string): string {
  const m = html.match(pattern);
  if (!m) throw new Error(`shell has no ${what}`);
  return html.replace(pattern, () => make(m));
}

/** Head metadata for one page (M5-D2). og:url and og:image are left out until the address and an image exist. */
export interface PageMeta {
  description: string;
}

/** Replaces any description and og tags already in the head, then adds this page's, before </head>. */
function setMeta(html: string, page: PageHtml, meta: PageMeta): string {
  const description = escapeHtml(meta.description);
  const tags = [
    `<meta name="description" content="${description}">`,
    `<meta property="og:title" content="${escapeHtml(page.title)}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}">`,
  ];
  const cleaned = html.replace(/[ \t]*<meta (name="description"|property="og:[a-z_]+")[^>]*>\n?/g, '');
  return swap(cleaned, /<\/head>/, () => `    ${tags.join('\n    ')}\n  </head>`, '</head>');
}

/**
 * The static 404 (dist/404.html): the same built shell with no app script (the app would take over the page),
 * no module preloads, and the early mode script replaced by data-mode="simple" so the content is shown at once.
 */
export function notFoundHtml(shell: string): string {
  let html = shell
    .replace(/<script type="module"[^>]*>\s*<\/script>\n?/g, '')
    .replace(/<script type="module"[^>]*>[\s\S]*?<\/script>\n?/g, '')
    .replace(/<link rel="modulepreload"[^>]*>\n?/g, '')
    .replace(/<script>[\s\S]*?<\/script>\n?/g, '');
  html = swap(html, /<html([^>]*)>/, (m) => `<html${(m[1] ?? '').replace(/\sdata-mode="[^"]*"/, '')} data-mode="simple">`, '<html>');
  return fillShell(html, notFoundPage(), { description: `Page not found in ${SITE_NAME}.` });
}

/**
 * Fills the built shell with one page: <title>, <header id="hall-bar">, <main id="simple"> and the <body>
 * attributes. Attributes already on <main> (for example tabindex="-1") are kept. With meta, the head gets the
 * description and og tags too.
 */
export function fillShell(shell: string, page: PageHtml, meta?: PageMeta): string {
  const palette = PALETTES[page.room];
  let html = swap(shell, /<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(page.title)}</title>`, '<title>');
  if (meta) html = setMeta(html, page, meta);
  html = swap(
    html,
    /<header id="hall-bar"([^>]*)>[\s\S]*?<\/header>/,
    (m) => `<header id="hall-bar"${m[1] ?? ''}>\n${page.bar}\n</header>`,
    '<header id="hall-bar">',
  );
  html = swap(
    html,
    /<main id="simple"([^>]*)>[\s\S]*?<\/main>/,
    (m) => {
      const attrs = (m[1] ?? '').replace(/\s(data-route|data-room)="[^"]*"/g, '');
      return `<main id="simple"${attrs} data-route="${escapeHtml(page.route)}" data-room="${page.room}">\n${page.body}\n</main>`;
    },
    '<main id="simple">',
  );
  html = swap(
    html,
    /<body([^>]*)>/,
    (m) => {
      const attrs = (m[1] ?? '').replace(/\s(data-room|style)="[^"]*"/g, '');
      const style = `--room-field:${palette.field};--room-accent:${palette.accent}`;
      return `<body${attrs} data-room="${page.room}" style="${style}">`;
    },
    '<body>',
  );
  return html;
}

/** Output folder: HALL_OUT_DIR (relative to the repo root) or dist. Playwright uses dist-e2e. */
export function outputDir(root: string, env: NodeJS.ProcessEnv): string {
  return resolve(root, env.HALL_OUT_DIR ?? 'dist');
}

/**
 * Validates the exhibits, checks that every exhibit has its story and that no story lacks an exhibit,
 * then writes one HTML page per route. Returns the routes written.
 */
export async function renderSite(input: SiteInput): Promise<string[]> {
  const errors = validateExhibits(input.exhibits);
  if (!/<main id="simple"[^>]*>/.test(input.shell)) errors.push('shell has no <main id="simple"> element');

  const files = (await readdir(input.contentDir)).filter((f) => f.endsWith('.md'));
  const storyIds = new Set(files.map((f) => f.slice(0, -3)));
  const stories = new Map<string, string>();
  for (const e of input.exhibits) {
    if (!storyIds.has(e.id)) {
      errors.push(`exhibit "${e.id}": missing content/${e.id}.md`);
      continue;
    }
    const story = await readFile(join(input.contentDir, `${e.id}.md`), 'utf8');
    if (/<script/i.test(story)) errors.push(`content/${e.id}.md contains <script`);
    if (/javascript:/i.test(story)) errors.push(`content/${e.id}.md contains javascript:`);
    stories.set(e.id, story);
  }
  for (const id of storyIds) {
    if (!input.exhibits.some((e) => e.id === id)) errors.push(`content/${id}.md has no exhibit`);
  }
  if (errors.length > 0) throw new Error(`content check failed:\n${errors.join('\n')}`);

  const pages = routes(input.exhibits).map((route) => {
    const page = renderPage(route, input.exhibits, stories);
    if (!page) throw new Error(`route "${route}" has no page`);
    return page;
  });

  const written: string[] = [];
  for (const page of pages) {
    const html = fillShell(input.shell, page, { description: pageDescription(page.route, input.exhibits) });
    const file =
      page.route === '/' ? join(input.outDir, 'index.html') : join(input.outDir, page.route, 'index.html');
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, html, 'utf8');
    written.push(page.route);
  }
  await writeFile(join(input.outDir, '404.html'), notFoundHtml(input.shell), 'utf8');
  return written;
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMain) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const dist = outputDir(root, process.env);
  const shell = await readFile(join(dist, 'index.html'), 'utf8');
  const routesWritten = await renderSite({
    shell,
    exhibits: EXHIBITS,
    contentDir: join(root, 'content'),
    outDir: dist,
  });
  console.log(`prerender: wrote ${routesWritten.length} route pages`);
}
