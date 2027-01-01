// The one renderer for every route's HTML (m2-c-content). The prerender script and the app's panels both
// call renderPage, so the static pages and the in-app panels cannot drift. Browser-safe: no node: imports.
// Markup contract: docs/specs/m2-c-content.md. Every text value is HTML-escaped.
import { Marked, type Token } from 'marked';
import type { Category, Exhibit, PageHtml, PlaceId, RoomId } from '../types';
import { CATEGORIES, CATEGORY_NAMES, HALL_OF, PLACEHOLDER, ROOM_IDS, ROOM_MEANINGS, ROOM_NAMES, SITE_NAME } from './schema';
import { categoryPath, exhibitPath, normaliseRoute, roomPath, routes } from './routes';
import { CONTACT, isAllowedContactHref, linkedAnswers, type Contact } from './contact';

export { routes };

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);
}

/** The front door title is exactly "MyCareer"; every other page is "<page> | MyCareer" (M5-D). */
export function pageTitle(route: string, title: string): string {
  return route === '/' ? SITE_NAME : `${title} | ${SITE_NAME}`;
}

/** Shown in place of exhibits on rooms that have no content yet (the PRD says "to be supplied"). */
const EMPTY_NOTE: Partial<Record<RoomId, string>> = {
  personal: `${ROOM_MEANINGS.personal}, to be supplied.`,
};

/** Shown when no contact answer has a link yet (M5-B2). Honest: nothing is guessed. */
export const CONTACT_EMPTY = 'Contact links are coming.';

/**
 * The Press Conference question and its linked answers (M5-B2). The block keeps the class press-question: ui-dev
 * restyles this same block into the panel. Answers with href null are not shown. Throws on a link the contact
 * rules refuse, so a bad href cannot reach the page.
 */
export function renderPressQuestion(contact: Contact = CONTACT): string {
  const links = linkedAnswers(contact).map((a) => {
    if (!isAllowedContactHref(a.href)) throw new Error(`contact answer "${a.id}": href must be mailto:, https: or a site path`);
    const external = a.href.startsWith('https://') ? ' rel="noopener"' : '';
    return `<li><a href="${escapeHtml(a.href)}"${external}>${escapeHtml(a.label)}</a></li>`;
  });
  const answers = links.length > 0 ? `<ul class="answers">${links.join('')}</ul>` : `<p class="empty">${escapeHtml(CONTACT_EMPTY)}</p>`;
  return `<section class="press-question"><h2>${escapeHtml(contact.question)}</h2>${answers}</section>`;
}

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
    `${e.year ? ` <span class="year">(${escapeHtml(e.year)})</span>` : ''}${chip(e.status)}` +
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

/** Fact labels: the locker room speaks of dates and titles, the school room of what was studied (M5-D section 4). */
export function factLabels(room: RoomId): { year: string; role: string } {
  if (room === 'work') return { year: 'Dates', role: 'Title' };
  if (room === 'education') return { year: 'Year', role: 'Studied' };
  return { year: 'Year', role: 'My role' };
}

/** An escaped value, or null when there is no value (a blank string counts as none). */
function factValue(value: string | undefined): string | null {
  return value === undefined || value.trim() === '' ? null : escapeHtml(value);
}

/**
 * The facts list (M5-D section 4): one div per fact that has a value, in the order year, status, kind, role,
 * built with, result. A fact with no value is left out, never printed as a placeholder. '' when none.
 */
export function factsList(e: Exhibit): string {
  const labels = factLabels(e.room);
  const rows: Array<[string, string, string | null]> = [
    ['year', labels.year, factValue(e.year)],
    ['status', 'Status', e.status !== undefined ? chip(e.status).trim() : null],
    ['kind', 'Kind', e.category !== undefined ? escapeHtml(CATEGORY_NAMES[e.category]) : null],
    ['role', labels.role, factValue(e.role)],
    ['built-with', 'Built with', factValue(e.builtWith)],
    ['result', 'Result', factValue(e.result)],
  ];
  const items = rows
    .filter((row): row is [string, string, string] => row[2] !== null)
    .map(([fact, label, value]) => `<div data-fact="${fact}"><dt>${label}</dt><dd>${value}</dd></div>`);
  return items.length > 0 ? `<dl class="facts">${items.join('')}</dl>` : '';
}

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

  const parts = [`<article class="exhibit">`, `<h1>${escapeHtml(e.title)}</h1>`];
  const words = painted(e);
  if (words) parts.push(`<p class="painted">${escapeHtml(words)}</p>`);
  parts.push(`<p class="one-line">${escapeHtml(e.oneLine)}</p>`);
  const facts = factsList(e);
  if (facts) parts.push(facts);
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

/** The words painted on the press wall and the name plate (CLAUDE.md: the same words are always in the page). */
const PRESS_PAINTED = `${HALL_OF}, ${SITE_NAME}`;

function pressBuilt(): Built {
  return {
    room: 'press',
    title: ROOM_NAMES.press,
    body: [
      `<h1>${escapeHtml(ROOM_NAMES.press)}</h1>`,
      `<p class="painted">${escapeHtml(PRESS_PAINTED)}</p>`,
      renderPressQuestion(),
      BACK_TO_COURT,
    ].join('\n'),
  };
}

function roomBuilt(room: 'research' | 'education' | 'personal', exhibits: readonly Exhibit[]): Built {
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

/** The main heading of the front door and the court: the name, then the site name line (MyCareer). Exactly one h1. */
function hallHeading(): string {
  return `<h1>${escapeHtml(HALL_OF)}</h1>\n<p class="hall-of">${escapeHtml(SITE_NAME)}</p>`;
}

/** Builds the page for one normalised route, or null when the route is unknown. */
function build(route: string, exhibits: readonly Exhibit[], stories: ReadonlyMap<string, string>): Built | null {
  if (route === '/') return { room: 'court', title: SITE_NAME, body: hallHeading() };
  if (route === '/court') return { room: 'court', title: 'Court', body: hallHeading() };
  if (route === roomPath('projects')) return projectsBuilt(exhibits);
  const category = CATEGORIES.find((c) => route === categoryPath(c));
  if (category) return categoryBuilt(category, exhibits);
  if (route === roomPath('work')) return workBuilt(exhibits);
  if (route === roomPath('press')) return pressBuilt();
  for (const room of ['research', 'education', 'personal'] as const) {
    if (route === roomPath(room)) return roomBuilt(room, exhibits);
  }
  const exhibit = exhibits.find((e) => exhibitPath(e) === route);
  if (exhibit) {
    return { room: exhibit.room, title: exhibit.title, body: exhibitBody(exhibit, stories.get(exhibit.id) ?? '', exhibits) };
  }
  return null;
}

/**
 * The description for <meta name="description"> and og:description (M5-D2). It uses only names, titles, categories,
 * dates and statuses from the data, never a one-liner or a placeholder. Throws if a placeholder would reach it.
 */
export function pageDescription(route: string, exhibits: readonly Exhibit[]): string {
  const normalised = normaliseRoute(route);
  const exhibit = exhibits.find((e) => exhibitPath(e) === normalised);
  const category = CATEGORIES.find((c) => categoryPath(c) === normalised);
  const room = ROOM_IDS.find((r) => roomPath(r) === normalised);
  let text: string;
  if (normalised === '/') text = `${HALL_OF}'s portfolio, told as a basketball career.`;
  else if (normalised === '/court') text = `The court of ${SITE_NAME}: ${ROOM_IDS.map((r) => ROOM_NAMES[r]).join(', ')}.`;
  else if (exhibit) {
    const year = exhibit.year.trim() === '' ? '' : ` (${exhibit.year})`;
    const status = exhibit.status === undefined ? '' : `, ${exhibit.status}`;
    text = `${exhibit.title}${year}${status}. ${ROOM_NAMES[exhibit.room]} in ${SITE_NAME}.`;
  } else if (category) text = `${CATEGORY_NAMES[category]} projects, in ${SITE_NAME}.`;
  else if (room) text = `${ROOM_NAMES[room]}: ${ROOM_MEANINGS[room]}, in ${SITE_NAME}.`;
  else text = `Page not found in ${SITE_NAME}.`;
  if (text.includes(PLACEHOLDER)) throw new Error(`description for "${normalised}" holds a placeholder`);
  return text;
}

/** The 404 page (not a route): the same frame as every page, with links to the court and the six rooms. */
export function notFoundPage(): PageHtml {
  const rooms = ROOM_IDS.map((r) => `<li><a href="${roomPath(r)}">${escapeHtml(ROOM_NAMES[r])}</a></li>`);
  return {
    route: '/404',
    title: pageTitle('/404', 'Page not found'),
    room: 'court',
    bar: bar('/court', 'court'),
    body: [
      `<h1>Page not found</h1>`,
      `<p>There is nothing at this address in ${escapeHtml(SITE_NAME)}.</p>`,
      `<nav aria-label="Go to"><ul><li><a href="/court">The court</a></li>${rooms.join('')}</ul></nav>`,
    ].join('\n'),
  };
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
