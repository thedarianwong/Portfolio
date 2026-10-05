/**
 * The seven acts of the terminal, in the order the webtoon told them:
 * intro, leadership, skills, projects, work experience, close.
 *
 * This replaces the six-beat film config. The difference that matters: an act
 * owns real content of arbitrary height, so act boundaries come from where the
 * section actually sits in the document rather than from a fixed 4s grid.
 */
export interface Act {
  readonly index: number;
  readonly id: string;
  /** Terminal section code, e.g. "02". */
  readonly code: string;
  readonly title: string;
  /** One-line terminal subtitle under the section rule. */
  readonly brief: string;
  /** Accent colour token id, resolved through theme.ts. */
  readonly accent: string;
  /** Canvas formation that runs behind this act. */
  readonly formation: string;
}

export const ACTS: readonly Act[] = [
  {
    index: 0,
    id: 'hero',
    code: '00',
    title: 'DARIAN WONG',
    brief: 'Data & fullstack engineer · Vancouver, BC',
    accent: 'amber',
    formation: 'drift',
  },
  {
    index: 1,
    id: 'profile',
    code: '01',
    title: 'PROFILE',
    brief: 'Who is behind the terminal',
    accent: 'data',
    formation: 'line',
  },
  {
    index: 2,
    id: 'leadership',
    code: '02',
    title: 'LEADERSHIP',
    brief: 'Teams built, people backed',
    accent: 'amber',
    formation: 'network',
  },
  {
    index: 3,
    id: 'skills',
    code: '03',
    title: 'SKILLS',
    brief: 'The stack, by depth',
    accent: 'bull',
    formation: 'bars',
  },
  {
    index: 4,
    id: 'projects',
    code: '04',
    title: 'PROJECTS',
    brief: 'Shipped, and still running',
    accent: 'data',
    formation: 'candles',
  },
  {
    index: 5,
    id: 'experience',
    code: '05',
    title: 'EXPERIENCE',
    brief: 'Production systems, real deadlines',
    accent: 'bull',
    formation: 'pipeline',
  },
  {
    index: 6,
    id: 'contact',
    code: '06',
    title: 'OPEN TO WORK',
    brief: 'Available 2026 · Vancouver or remote',
    accent: 'amber',
    formation: 'drift',
  },
] as const;

export const ACT_COUNT = ACTS.length;

export function actById(id: string): Act | undefined {
  return ACTS.find((a) => a.id === id);
}
