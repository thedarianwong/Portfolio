// Writes static HTML for every route (FR-6, FR-18). Runs after `vite build`: it reads dist/index.html as the
// shell, fills <title> and <main id="simple">, and writes dist/<route>/index.html. Same data as the app.
// Plain semantic HTML: no extra scripts, no styling. Every text value is HTML-escaped.
import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { marked } from 'marked';
import { EXHIBITS } from '../src/data/exhibits';
import {
  CATEGORIES,
  CATEGORY_NAMES,
  PLACEHOLDER,
  ROOM_IDS,
  ROOM_NAMES,
  validateExhibits,
} from '../src/data/schema';
import type { Category, Exhibit, RoomId } from '../src/types';

export interface SiteInput {
  /** Contents of the built shell (dist/index.html). */
  shell: string;
  exhibits: readonly Exhibit[];
  /** Folder holding <id>.md for every exhibit. */
  contentDir: string;
  /** Output root (dist). Routes are written under it; '/' overwrites the shell. */
  outDir: string;
}

export interface Page {
  /** URL path, e.g. '/projects/data'. '/' is the front door. */
  route: string;
  title: string;
  body: string;
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);
}

/** Shown in place of exhibits on rooms that have no content yet (the PRD says "to be supplied"). */
const EMPTY_NOTE: Partial<Record<RoomId, string>> = {
  personal: 'Personal interests, to be supplied.',
  press: 'Contact links, resume and socials, to be supplied.',
};

const CATEGORY_DESCRIPTION: Partial<Record<Category, string>> = {
  'real-consumers': 'Products real people use today. Planned and concept work stays out until it has users.',
};

function roomPath(room: RoomId): string {
  return `/${room}`;
}

function categoryPath(category: Category): string {
  return `/projects/${category}`;
}

function exhibitPath(e: Exhibit): string {
  return `/${e.room}/${e.id}`;
}

function chip(status: string | undefined): string {
  return status === undefined ? '' : ` <span class="chip">${escapeHtml(status)}</span>`;
}

function courtLinks(): string {
  const items = ROOM_IDS.map(
    (room) => `<li><a href="${roomPath(room)}">${escapeHtml(ROOM_NAMES[room])}</a></li>`,
  );
  return `<nav aria-label="Rooms"><ul>${items.join('')}</ul></nav>`;
}

function exhibitList(list: readonly Exhibit[]): string {
  const items = list.map((e) => {
    const captain = e.captain ? ' <abbr title="Captain">C</abbr>' : '';
    return (
      `<li><a href="${escapeHtml(exhibitPath(e))}">${escapeHtml(e.title)}</a>${captain}` +
      ` <span>(${escapeHtml(e.year)})</span>${chip(e.status)}` +
      ` <span>${escapeHtml(e.oneLine)}</span></li>`
    );
  });
  return `<ul>${items.join('')}</ul>`;
}

function emptyNote(note: string): string {
  return `<p>${escapeHtml(PLACEHOLDER)} ${escapeHtml(note)}</p>`;
}

const BACK_TO_COURT = '<p><a href="/court">Back to court</a></p>';

function assertSafeHref(href: string, where: string): string {
  if (!/^(https?:\/\/|mailto:)/.test(href)) {
    throw new Error(`${where}: link must start with https:// or mailto:`);
  }
  return escapeHtml(href);
}

function renderStory(markdown: string): string {
  // The file's leading "# title" duplicates the page h1, so it is dropped. Other headings move down one level.
  const body = markdown.replace(/^#\s+[^\n]*\n*/, '');
  const html = String(marked.parse(body, { async: false }));
  return html.replace(/<h1(\s|>)/g, '<h2$1').replace(/<\/h1>/g, '</h2>');
}

function exhibitPage(e: Exhibit, markdown: string, exhibits: readonly Exhibit[]): Page {
  const where = `exhibit "${e.id}"`;
  const back = e.category ? categoryPath(e.category) : roomPath(e.room);
  const backName = e.category ? CATEGORY_NAMES[e.category] : ROOM_NAMES[e.room];

  const facts: string[] = [`<dt>Year</dt><dd>${escapeHtml(e.year)}</dd>`];
  if (e.status !== undefined) facts.push(`<dt>Status</dt><dd>${chip(e.status).trim()}</dd>`);
  if (e.role !== undefined) facts.push(`<dt>Role</dt><dd>${escapeHtml(e.role)}</dd>`);
  if (e.org !== undefined) facts.push(`<dt>Org</dt><dd>${escapeHtml(e.org)}</dd>`);

  const linkLabels: Array<[keyof Exhibit['links'], string]> = [
    ['repo', 'Repository'],
    ['demo', 'Demo'],
    ['writeup', 'Write-up'],
  ];
  const links = linkLabels.flatMap(([key, label]) => {
    const href = e.links[key];
    return href === undefined ? [] : [`<li><a href="${assertSafeHref(href, where)}">${label}</a></li>`];
  });

  const seeAlso = e.seeAlso.map((id) => {
    const target = exhibits.find((x) => x.id === id);
    if (!target) throw new Error(`exhibit "${e.id}": seeAlso target "${id}" is not in the list`);
    const label = target.title;
    const href = exhibitPath(target);
    return `<li><a href="${escapeHtml(href)}">${escapeHtml(label)}</a></li>`;
  });

  const parts = [
    `<h1>${escapeHtml(e.title)}</h1>`,
    `<dl>${facts.join('')}</dl>`,
    `<p>${escapeHtml(e.oneLine)}</p>`,
  ];
  if (links.length > 0) parts.push(`<section><h2>Links</h2><ul>${links.join('')}</ul></section>`);
  parts.push(`<section><h2>Story</h2>${renderStory(markdown)}</section>`);
  if (seeAlso.length > 0) parts.push(`<section><h2>See also</h2><ul>${seeAlso.join('')}</ul></section>`);
  parts.push(`<p><a href="${back}">Back to ${escapeHtml(backName)}</a></p>`, BACK_TO_COURT);

  return { route: exhibitPath(e), title: e.title, body: parts.join('\n') };
}

function roomPages(exhibits: readonly Exhibit[]): Page[] {
  const pages: Page[] = [];
  const inRoom = (room: RoomId) => exhibits.filter((e) => e.room === room);

  // Walk of Fame: the three frames, then projects with no frame yet.
  const projects = inRoom('projects');
  const frames = CATEGORIES.map(
    (c) => `<li><a href="${categoryPath(c)}">${escapeHtml(CATEGORY_NAMES[c])}</a></li>`,
  );
  const unplaced = projects.filter((e) => e.category === undefined);
  pages.push({
    route: roomPath('projects'),
    title: ROOM_NAMES.projects,
    body: [
      `<h1>${escapeHtml(ROOM_NAMES.projects)}</h1>`,
      `<nav aria-label="Frames"><ul>${frames.join('')}</ul></nav>`,
      ...(unplaced.length > 0 ? [`<h2>To be placed</h2>`, exhibitList(unplaced)] : []),
      BACK_TO_COURT,
    ].join('\n'),
  });

  for (const category of CATEGORIES) {
    const list = projects.filter((e) => e.category === category);
    const content = list.length > 0 ? exhibitList(list) : emptyNote('No exhibits here yet.');
    pages.push({
      route: categoryPath(category),
      title: CATEGORY_NAMES[category],
      body: [
        `<h1>${escapeHtml(CATEGORY_NAMES[category])}</h1>`,
        ...(CATEGORY_DESCRIPTION[category] ? [`<p>${escapeHtml(CATEGORY_DESCRIPTION[category] ?? '')}</p>`] : []),
        content,
        `<p><a href="${roomPath('projects')}">Back to ${escapeHtml(ROOM_NAMES.projects)}</a></p>`,
        BACK_TO_COURT,
      ].join('\n'),
    });
  }

  // Locker room: the work wall and the captain's wall.
  const work = inRoom('work');
  const workWall = work.filter((e) => e.wall !== 'captain');
  const captainWall = work.filter((e) => e.wall === 'captain');
  pages.push({
    route: roomPath('work'),
    title: ROOM_NAMES.work,
    body: [
      `<h1>${escapeHtml(ROOM_NAMES.work)}</h1>`,
      `<h2>Work</h2>`,
      workWall.length > 0 ? exhibitList(workWall) : emptyNote('No exhibits here yet.'),
      `<h2>Captain's wall</h2>`,
      captainWall.length > 0 ? exhibitList(captainWall) : emptyNote('No exhibits here yet.'),
      BACK_TO_COURT,
    ].join('\n'),
  });

  for (const room of ['research', 'education', 'personal', 'press'] as const) {
    const list = inRoom(room);
    const content = list.length > 0 ? exhibitList(list) : emptyNote(EMPTY_NOTE[room] ?? 'No exhibits here yet.');
    pages.push({
      route: roomPath(room),
      title: ROOM_NAMES[room],
      body: [`<h1>${escapeHtml(ROOM_NAMES[room])}</h1>`, content, BACK_TO_COURT].join('\n'),
    });
  }

  return pages;
}

function allPages(exhibits: readonly Exhibit[], stories: ReadonlyMap<string, string>): Page[] {
  const frontDoor: Page = {
    route: '/',
    title: 'Hall of Fame',
    body: `<h1>Hall of Fame</h1>\n${courtLinks()}`,
  };
  const court: Page = {
    route: '/court',
    title: 'Court',
    body: `<h1>Court</h1>\n${courtLinks()}`,
  };
  const exhibitPages = exhibits.map((e) => exhibitPage(e, stories.get(e.id) ?? '', exhibits));
  return [frontDoor, court, ...roomPages(exhibits), ...exhibitPages];
}

/** The front door title is exactly "Hall of Fame"; every other page is "<page> | Hall of Fame". */
export function pageTitle(route: string, title: string): string {
  return route === '/' ? 'Hall of Fame' : `${title} | Hall of Fame`;
}

export function fillShell(shell: string, page: Page): string {
  const title = `<title>${escapeHtml(pageTitle(page.route, page.title))}</title>`;
  const titled = shell.replace(/<title>[\s\S]*?<\/title>/, () => title);
  const mainPattern = /<main id="simple">[\s\S]*?<\/main>/;
  if (!mainPattern.test(titled)) {
    throw new Error('shell has no <main id="simple"> element');
  }
  const main = `<main id="simple">\n${page.body}\n</main>`;
  return titled.replace(mainPattern, () => main);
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
  if (!input.shell.includes('<main id="simple">')) errors.push('shell has no <main id="simple"> element');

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

  const written: string[] = [];
  for (const page of allPages(input.exhibits, stories)) {
    const html = fillShell(input.shell, page);
    const file =
      page.route === '/' ? join(input.outDir, 'index.html') : join(input.outDir, page.route, 'index.html');
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, html, 'utf8');
    written.push(page.route);
  }
  return written;
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMain) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const dist = outputDir(root, process.env);
  const shell = await readFile(join(dist, 'index.html'), 'utf8');
  const routes = await renderSite({
    shell,
    exhibits: EXHIBITS,
    contentDir: join(root, 'content'),
    outDir: dist,
  });
  console.log(`prerender: wrote ${routes.length} route pages`);
}
