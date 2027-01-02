// The Japanese room titles (M6-B, ADR-005) and the six room icons. The words are decoration: every place that shows them is
// aria-hidden, lang="ja" and takes no pointer events, so a screen reader and a link's name never read them. The English names
// stay the real names (src/data/schema.ts).
export interface JaTitle {
  /** The main word, large. */
  main: string;
  /** The smaller second word: the time of day. */
  sub: string;
}

/** Keyed by the place the body carries (`body[data-room]`): the court and the six rooms. */
export const JA_TITLES: Readonly<Record<string, JaTitle>> = {
  court: { main: '体育館', sub: '夕陽' },
  projects: { main: '殿堂', sub: '夕方' },
  work: { main: '部室', sub: '夕焼け' },
  research: { main: '作戦会議', sub: '日暮れ' },
  education: { main: '永久欠番', sub: '黄昏' },
  personal: { main: '自主練', sub: '夕映え' },
  press: { main: '記者会見', sub: '放課後' },
};

/** The word on each room's button: the main word only. */
export const DOOR_WORD = (room: string): string => JA_TITLES[room]?.main ?? '';

const svg = (d: string): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true">${d}</svg>`;

/** One line icon per room: trophy, locker jersey, tape, microphone, retired banner, ball. */
export const DOOR_ICONS: Readonly<Record<string, string>> = {
  projects: svg('<path d="M7 3h10v6a5 5 0 0 1-10 0zM7 5H3c0 4 2 6 4.5 6M17 5h4c0 4-2 6-4.5 6M12 14v4M8 21h8M9 18h6"/>'),
  work: svg('<path d="M8 3c0 4-1 6-4 7v11h16V10c-3-1-4-3-4-7M8 3c0 4 1.5 6 4 6s4-2 4-6M4 17h16"/>'),
  research: svg('<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M6 8.5h12"/><circle cx="8" cy="14" r="2"/><circle cx="16" cy="14" r="2"/><path d="M10 14h4"/>'),
  press: svg('<rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>'),
  education: svg('<path d="M3 3h18M6 3v17l6-4 6 4V3M10 8l2-1v6"/>'),
  personal: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c4 4 4 8.8 0 12.8M18.4 5.6c-4 4-4 8.8 0 12.8"/>'),
};
