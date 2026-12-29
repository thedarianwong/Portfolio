// Fixture HallContent for the UI tests and the harness. It follows the markup contract in
// docs/specs/m2-c-content.md but is independent of src/data/pages.ts, so lane B builds without lane C.
import { PALETTES } from '../../src/data/palettes';
import type { Category, Exhibit, HallContent, PageHtml, PlaceId, RoomId, Status } from '../../src/types';

const ROOMS: readonly RoomId[] = ['projects', 'work', 'research', 'education', 'personal', 'press'];
const CATEGORY_LIST: readonly Category[] = ['real-consumers', 'data', 'software'];

const NAMES: Record<RoomId, string> = {
  projects: 'Walk of Fame',
  work: 'Locker Room',
  research: 'Film Study',
  education: 'The Retirement',
  personal: 'Shoot Around',
  press: 'Press Conference',
};
const MEANINGS: Record<RoomId, string> = {
  projects: 'Projects',
  work: 'Work and leadership',
  research: 'Research',
  education: 'Education',
  personal: 'Personal interests',
  press: 'Contact',
};

function ex(
  id: string,
  room: RoomId,
  title: string,
  extra: Partial<Exhibit> = {},
): Exhibit {
  return { id, room, year: '2026', title, oneLine: `One line about ${title}.`, links: {}, seeAlso: [], highlights: [], ...extra };
}

export const FIXTURE_EXHIBITS: readonly Exhibit[] = [
  ex('unified-quant-system', 'projects', 'Unified Quant System', { category: 'data', status: 'Live', seeAlso: ['factor-research'] }),
  ex('news-digest', 'projects', 'News Digest', { category: 'data', status: 'Scoped' }),
  ex('cafe-shift-scheduler', 'projects', 'Cafe Shift Scheduler', { category: 'software', status: 'Planning' }),
  ex('software-factory', 'projects', 'Software Factory', { category: 'software', status: 'Concept' }),
  // Made-up stress title, not a real exhibit: proves long titles wrap inside the plaque.
  ex('long-title-fixture', 'projects', 'Long Title Fixture for Plaque Wrap Testing Only', { category: 'data', status: 'Planning' }),
  ex('munch', 'projects', 'Munch', { category: 'real-consumers', status: 'Shipped', links: { repo: 'https://example.com/munch' } }),
  ex('moodscapist', 'projects', 'Moodscapist', { status: 'Brainstorm' }),
  ex('factor-research', 'research', 'Factor Research', { status: 'Study', seeAlso: ['unified-quant-system'] }),
  ex('prediction-markets', 'research', 'Sentiment vs Prediction Markets', { status: 'Study' }),
  ex('agent-company', 'research', 'The Agent Company Question', { status: 'Study' }),
  ex('nutrition', 'research', 'Confidence Scored Nutrition', { status: 'Live' }),
  ex('bci', 'work', 'BCI', { wall: 'work', status: 'Current', role: 'Data and Analytics Engineer', org: 'BCI' }),
  ex('club', 'work', 'Student Club', { wall: 'captain', captain: true, status: 'Past', role: 'President', org: 'Club' }),
  ex('surge', 'work', 'Surge', { wall: 'captain', status: 'Past' }),
  // Longest real title: it must wrap inside the plaque and never clip the chip (phone, 390 px).
  ex('sfu-msc', 'work', 'SFU Malaysia-Singaporean Club', { wall: 'captain', captain: true, status: 'Past', role: 'President', org: 'SFU' }),
  // The Retirement: newest first, as the data lists them. The painted words are `lettering` and `number`.
  ex('sfu', 'education', 'Simon Fraser University', { status: 'Graduated', year: '2026', org: 'Simon Fraser University', lettering: 'SFU', number: '26', jersey: '#A6192E', trim: '#FFFFFF' }),
  ex('maktab-duli', 'education', 'Maktab Duli', { status: 'Graduated', year: '2018', org: 'Maktab Duli', lettering: 'MD', number: '18', jersey: '#17181C', trim: '#C3C7CC' }),
  ex('chung-hwa-middle-school', 'education', 'Chung Hwa Middle School', { status: 'Graduated', year: '2016', org: 'Chung Hwa Middle School', lettering: 'CHMS', number: '16', jersey: '#F26A1B', trim: '#0B6B3A' }),
];

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// The front door and the court (M5-C): the name is the one h1, with Hall of Fame under it, as src/data/pages.ts.
const HALL_HEADING = '<h1>Darian Wong</h1>\n<p class="hall-of">Hall of Fame</p>';

function placeOf(route: string): PlaceId {
  const first = route.split('/')[1] ?? '';
  return (ROOMS as readonly string[]).includes(first) ? (first as RoomId) : 'court';
}

function barFor(route: string): string {
  const here = placeOf(route);
  const isExact = route === '/' || route === '/court' || ROOMS.some((r) => route === `/${r}`);
  const back = route === '/' || route === '/court' ? '' : '<a class="back-to-court" href="/court">Back to court</a>';
  const links = ROOMS.map((room) => {
    const current = room === here ? (isExact ? ' aria-current="page"' : ' aria-current="location"') : '';
    return `<a href="/${room}" data-room="${room}"${current}><span class="sign">${NAMES[room]}</span><span class="meaning">${MEANINGS[room]}</span></a>`;
  }).join('');
  return `${back}<nav class="jumbotron" aria-label="Hall">${links}</nav><div class="hall-controls"></div>`;
}

function chip(status: Status | undefined): string {
  return status === undefined ? '' : `<span class="chip" data-status="${status}">${status}</span>`;
}

function plaques(list: readonly Exhibit[]): string {
  if (list.length === 0) return '<p class="empty">[PLACEHOLDER]</p>';
  // Same markup as lane C's pages.ts plaque().
  const items = list.map(
    (e) =>
      `<li class="plaque"><a href="/${e.room}/${e.id}">${escape(e.title)}</a>${e.captain ? ' <abbr title="Captain">C</abbr>' : ''}` +
      ` <span class="year">(${e.year})</span>${chip(e.status)}` +
      ` <span class="one-line">${escape(e.oneLine)}</span></li>`,
  );
  return `<ul class="plaques">${items.join('')}</ul>`;
}

function exhibitBody(e: Exhibit): string {
  const links = Object.values(e.links).map((href) => `<li><a href="${href}">${href}</a></li>`);
  const also = e.seeAlso
    .map((id) => FIXTURE_EXHIBITS.find((x) => x.id === id))
    .filter((x): x is Exhibit => x !== undefined)
    .map((x) => `<li><a href="/${x.room}/${x.id}">${escape(x.title)}</a></li>`);
  return [
    '<article class="exhibit">',
    `<p class="year">${e.year} ${chip(e.status)}</p>`,
    `<h1>${escape(e.title)}</h1>`,
    e.role === undefined ? '' : `<p class="role">${escape(e.role)}</p>`,
    e.org === undefined ? '' : `<p class="org">${escape(e.org)}</p>`,
    `<p class="one-line">${escape(e.oneLine)}</p>`,
    `<ul class="links">${links.join('')}</ul>`,
    '<section class="story"><h2>Story</h2><p>The story goes here. Select this text to copy it.</p></section>',
    `<section class="see-also"><h2>See also</h2><ul>${also.join('')}</ul></section>`,
    `<p><a href="/${e.room}">Back to ${NAMES[e.room]}</a></p>`,
    '</article>',
  ].join('');
}

export function fixtureRoutes(): string[] {
  return [
    '/',
    '/court',
    ...ROOMS.map((r) => `/${r}`),
    ...CATEGORY_LIST.map((c) => `/projects/${c}`),
    ...FIXTURE_EXHIBITS.map((e) => `/${e.room}/${e.id}`),
  ];
}

function buildPage(route: string): PageHtml | null {
  if (!fixtureRoutes().includes(route)) return null;
  const room = placeOf(route);
  const parts = route.split('/').filter(Boolean);
  let title = 'Hall of Fame';
  let body: string;

  const exhibit = FIXTURE_EXHIBITS.find((e) => parts.length === 2 && e.id === parts[1]);
  const category = parts[0] === 'projects' && parts.length === 2 && exhibit === undefined ? (parts[1] as Category) : null;

  if (exhibit !== undefined) {
    title = `${exhibit.title} | Hall of Fame`;
    body = exhibitBody(exhibit);
  } else if (category !== null) {
    title = `${category} | Hall of Fame`;
    body = `<h1>${category}</h1>${plaques(FIXTURE_EXHIBITS.filter((e) => e.category === category))}<p><a href="/projects">Back to Walk of Fame</a></p>`;
  } else if (route === '/') {
    body = HALL_HEADING;
  } else if (route === '/court') {
    title = 'Court | Hall of Fame';
    body = HALL_HEADING;
  } else {
    const r = room as RoomId;
    title = `${NAMES[r]} | Hall of Fame`;
    const list = FIXTURE_EXHIBITS.filter((e) => e.room === r);
    const frames =
      r === 'projects'
        ? `<nav aria-label="Frames"><ul>${CATEGORY_LIST.map((c) => `<li><a href="/projects/${c}">${c}</a></li>`).join('')}</ul></nav>`
        : '';
    body = `<h1>${NAMES[r]}</h1>${frames}${plaques(r === 'projects' ? [] : list)}`;
  }
  return { route, title, room, bar: barFor(route), body };
}

export function createFixtureContent(): HallContent {
  return {
    exhibits: FIXTURE_EXHIBITS,
    palettes: PALETTES,
    routes: fixtureRoutes,
    page: (route) => Promise.resolve(buildPage(route)),
  };
}

/** Writes the prerendered shell for a route into the document, as the static page would have it. */
export function prerenderShell(route: string): void {
  const page = buildPage(route);
  if (page === null) throw new Error(`unknown fixture route ${route}`);
  document.title = page.title;
  document.body.innerHTML = [
    '<a class="skip-link" href="#simple">Skip to content</a>',
    `<header id="hall-bar">${page.bar}</header>`,
    '<div id="hall-stage" hidden></div>',
    `<main id="simple" tabindex="-1" data-route="${page.route}" data-room="${page.room}">${page.body}</main>`,
  ].join('');
  document.body.dataset['room'] = page.room;
}
