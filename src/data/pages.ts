// The one renderer for every route's HTML (m2-c-content). The prerender script and the app's panels both
// call renderPage, so the static pages and the in-app panels cannot drift. Browser-safe: no node: imports.
// Markup contract: docs/specs/m2-c-content.md. Every text value is HTML-escaped.
import { Marked, type Token } from 'marked';
import type { Category, Exhibit, PageHtml, PlaceId, RoomId } from '../types';
import { CATEGORIES, CATEGORY_NAMES, HALL_OF, PLACEHOLDER, ROOM_IDS, ROOM_MEANINGS, ROOM_NAMES } from './schema';
import { categoryPath, exhibitPath, normaliseRoute, roomPath, routes } from './routes';

export { routes };

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);
}

/** The front door title is exactly "Hall of Fame"; every other page is "<page> | Hall of Fame". */
export function pageTitle(route: string, title: string): string {
  return route === '/' ? 'Hall of Fame' : `${title} | Hall of Fame`;
}

/** Shown in place of exhibits on rooms that have no content yet (the PRD says "to be supplied"). */
const EMPTY_NOTE: Partial<Record<RoomId, string>> = {
  personal: `${ROOM_MEANINGS.personal}, to be supplied.`,
  press: 'Contact links, resume and socials, to be supplied.',
};

const CATEGORY_DESCRIPTION: Partial<Record<Category, string>> = {
  'real-consumers': 'Products real people use today. Planned and concept work stays out until it has users.',
};

interface Built {
  room: PlaceId;
  title: string;
  body: string;
}

export function chip(status: string | undefined): string {
  if (status === undefined) return '';
  const label = escapeHtml(status);
  return ` <span class="chip" data-status="${label}">${label}</span>`;
}

const SAFE_HREF = /^(https:\/\/|mailto:)/;

function assertSafeHref(href: string, where: string): string {
  if (!SAFE_HREF.test(href)) {
    throw new Error(`${where}: link must start with https:// or mailto:`);
  }
  return escapeHtml(href);
}

/** Story markdown uses its own parser instance; every link token must pass the same href rule. */
const storyParser = new Marked({
  walkTokens(token: Token) {
    if (token.type === 'link' && !SAFE_HREF.test(token.href)) {
      throw new Error(`story link must start with https:// or mailto: (found "${token.href}")`);
    }
  },
});

/** The file's leading "# title" duplicates the page h1, so it is dropped. Other headings move down one level. */
export function renderStory(markdown: string): string {
  const body = markdown.replace(/^#\s+[^\n]*\n*/, '');
  const html = String(storyParser.parse(body, { async: false }));
  return html.replace(/<h1(\s|>)/g, '<h2$1').replace(/<\/h1>/g, '</h2>');
}

/** The #hall-bar inner HTML: Back to court (not on / or /court), the jumbotron, then the controls mount. */
function bar(route: string, room: PlaceId): string {
  const back = route === '/' || route === '/court' ? '' : '<a class="back-to-court" href="/court">Back to court</a>';
  const links = ROOM_IDS.map((r) => {
    const href = roomPath(r);
    let aria = '';
    if (route === href) aria = ' aria-current="page"';
    else if (room === r) aria = ' aria-current="location"';
    const sign = `<span class="sign">${escapeHtml(ROOM_NAMES[r])}</span>`;
    const meaning = `<span class="meaning">${escapeHtml(ROOM_MEANINGS[r])}</span>`;
    return `<a href="${href}" data-room="${r}"${aria}>${sign}${meaning}</a>`;
  });
  return `${back}<nav class="jumbotron" aria-label="Hall">${links.join('')}</nav><div class="hall-controls"></div>`;
}

/** The words painted on a jersey, e.g. "SFU 26". Empty when the exhibit has no lettering or number. */
export function painted(e: Exhibit): string {
  return e.lettering !== undefined && e.number !== undefined ? `${e.lettering} ${e.number}` : '';
}

function plaque(e: Exhibit): string {
  const words = painted(e);
  const paint = words ? ` <span class="painted">${escapeHtml(words)}</span>` : '';
  return (
    `<li class="plaque"><a href="${escapeHtml(exhibitPath(e))}">${escapeHtml(e.title)}</a>${paint}` +
    ` <span class="year">(${escapeHtml(e.year)})</span>${chip(e.status)}` +
    ` <span class="one-line">${escapeHtml(e.oneLine)}</span></li>`
  );
}

function plaques(list: readonly Exhibit[]): string {
  return `<ul class="plaques">${list.map(plaque).join('')}</ul>`;
}

function emptyOr(list: readonly Exhibit[], note: string): string {
  return list.length > 0 ? plaques(list) : `<p class="empty">${escapeHtml(PLACEHOLDER)} ${escapeHtml(note)}</p>`;
}

const BACK_TO_COURT = '<p><a href="/court">Back to court</a></p>';

function exhibitBody(e: Exhibit, markdown: string, exhibits: readonly Exhibit[]): string {
  const where = `exhibit "${e.id}"`;
  const back = e.category ? categoryPath(e.category) : roomPath(e.room);
  const backName = e.category ? CATEGORY_NAMES[e.category] : ROOM_NAMES[e.room];

  const links: string[] = [];
  const linkLabels: Array<[keyof Exhibit['links'], string]> = [
    ['repo', 'Repository'],
    ['demo', 'Demo'],
    ['writeup', 'Write-up'],
  ];
  for (const [key, label] of linkLabels) {
    const href = e.links[key];
    if (href !== undefined) links.push(`<li><a href="${assertSafeHref(href, where)}">${label}</a></li>`);
  }

  const seeAlso = e.seeAlso.map((id) => {
    const target = exhibits.find((x) => x.id === id);
    if (!target) throw new Error(`exhibit "${e.id}": seeAlso target "${id}" is not in the list`);
    return `<li><a href="${escapeHtml(exhibitPath(target))}">${escapeHtml(target.title)}</a></li>`;
  });

  const parts = [
    `<article class="exhibit">`,
    `<p class="year">${escapeHtml(e.year)}${chip(e.status)}</p>`,
    `<h1>${escapeHtml(e.title)}</h1>`,
  ];
  const words = painted(e);
  if (words) parts.push(`<p class="painted">${escapeHtml(words)}</p>`);
  if (e.role !== undefined) parts.push(`<p class="role">${escapeHtml(e.role)}</p>`);
  if (e.org !== undefined) parts.push(`<p class="org">${escapeHtml(e.org)}</p>`);
  parts.push(`<p class="one-line">${escapeHtml(e.oneLine)}</p>`);
  if (links.length > 0) parts.push(`<ul class="links">${links.join('')}</ul>`);
  parts.push(`<section class="story"><h2>Story</h2>${renderStory(markdown)}</section>`);
  if (seeAlso.length > 0) parts.push(`<section class="see-also"><h2>See also</h2><ul>${seeAlso.join('')}</ul></section>`);
  parts.push(`<p class="back"><a href="${back}">Back to ${escapeHtml(backName)}</a></p>`, BACK_TO_COURT, `</article>`);
  return parts.join('\n');
}

function projectsBuilt(exhibits: readonly Exhibit[]): Built {
  const projects = exhibits.filter((e) => e.room === 'projects');
  const frames = CATEGORIES.map((c) => `<li><a href="${categoryPath(c)}">${escapeHtml(CATEGORY_NAMES[c])}</a></li>`);
  const unplaced = projects.filter((e) => e.category === undefined);
  return {
    room: 'projects',
    title: ROOM_NAMES.projects,
    body: [
      `<h1>${escapeHtml(ROOM_NAMES.projects)}</h1>`,
      `<nav aria-label="Frames"><ul>${frames.join('')}</ul></nav>`,
      ...(unplaced.length > 0 ? [`<h2>To be placed</h2>`, plaques(unplaced)] : []),
      BACK_TO_COURT,
    ].join('\n'),
  };
}

function categoryBuilt(category: Category, exhibits: readonly Exhibit[]): Built {
  const list = exhibits.filter((e) => e.room === 'projects' && e.category === category);
  const description = CATEGORY_DESCRIPTION[category];
  return {
    room: 'projects',
    title: CATEGORY_NAMES[category],
    body: [
      `<h1>${escapeHtml(CATEGORY_NAMES[category])}</h1>`,
      ...(description ? [`<p>${escapeHtml(description)}</p>`] : []),
      emptyOr(list, 'No exhibits here yet.'),
      `<p><a href="${roomPath('projects')}">Back to ${escapeHtml(ROOM_NAMES.projects)}</a></p>`,
      BACK_TO_COURT,
    ].join('\n'),
  };
}

function workBuilt(exhibits: readonly Exhibit[]): Built {
  const work = exhibits.filter((e) => e.room === 'work');
  return {
    room: 'work',
    title: ROOM_NAMES.work,
    body: [
      `<h1>${escapeHtml(ROOM_NAMES.work)}</h1>`,
      `<h2>Work</h2>`,
      emptyOr(
        work.filter((e) => e.wall !== 'captain'),
        'No exhibits here yet.',
      ),
      `<h2>Leadership</h2>`,
      emptyOr(
        work.filter((e) => e.wall === 'captain'),
        'No exhibits here yet.',
      ),
      BACK_TO_COURT,
    ].join('\n'),
  };
}

function roomBuilt(room: 'research' | 'education' | 'personal' | 'press', exhibits: readonly Exhibit[]): Built {
  const list = exhibits.filter((e) => e.room === room);
  return {
    room,
    title: ROOM_NAMES[room],
    body: [
      `<h1>${escapeHtml(ROOM_NAMES[room])}</h1>`,
      emptyOr(list, EMPTY_NOTE[room] ?? 'No exhibits here yet.'),
      BACK_TO_COURT,
    ].join('\n'),
  };
}

/** The main heading of the front door and the court: the name, then the Hall of Fame line. Exactly one h1. */
function hallHeading(): string {
  return `<h1>${escapeHtml(HALL_OF)}</h1>\n<p class="hall-of">Hall of Fame</p>`;
}

/** Builds the page for one normalised route, or null when the route is unknown. */
function build(route: string, exhibits: readonly Exhibit[], stories: ReadonlyMap<string, string>): Built | null {
  if (route === '/') return { room: 'court', title: 'Hall of Fame', body: hallHeading() };
  if (route === '/court') return { room: 'court', title: 'Court', body: hallHeading() };
  if (route === roomPath('projects')) return projectsBuilt(exhibits);
  const category = CATEGORIES.find((c) => route === categoryPath(c));
  if (category) return categoryBuilt(category, exhibits);
  if (route === roomPath('work')) return workBuilt(exhibits);
  for (const room of ['research', 'education', 'personal', 'press'] as const) {
    if (route === roomPath(room)) return roomBuilt(room, exhibits);
  }
  const exhibit = exhibits.find((e) => exhibitPath(e) === route);
  if (exhibit) {
    return { room: exhibit.room, title: exhibit.title, body: exhibitBody(exhibit, stories.get(exhibit.id) ?? '', exhibits) };
  }
  return null;
}

/**
 * The HTML for one route, or null if the route is unknown. `stories` maps exhibit id to its markdown; a
 * missing story renders an empty Story section (the prerender refuses such content before it gets here).
 */
export function renderPage(route: string, exhibits: readonly Exhibit[], stories: ReadonlyMap<string, string>): PageHtml | null {
  const normalised = normaliseRoute(route);
  const built = build(normalised, exhibits, stories);
  if (!built) return null;
  return {
    route: normalised,
    title: pageTitle(normalised, built.title),
    room: built.room,
    bar: bar(normalised, built.room),
    body: built.body,
  };
}
