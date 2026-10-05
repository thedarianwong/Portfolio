import type { IconType } from 'react-icons';
import {
  LuBrainCircuit,
  LuChartLine,
  LuCloud,
  LuCode,
  LuDatabase,
  LuGlobe,
  LuLayers,
  LuServer,
  LuSmartphone,
} from 'react-icons/lu';

/**
 * Visual identity per category: a drawn icon and a two-stop field.
 *
 * Recognition on a wall of tiles happens by colour and mark long before any
 * title is read. Icons come from one Lucide set so the stroke weight stays
 * consistent -- a mix of unicode glyphs would read as whatever each font
 * happened to ship.
 *
 * `from`/`to` are literal hex because they are painted as a pair into a
 * gradient; a token indirection would hide the relationship between them.
 */
export interface CategoryLook {
  icon: IconType;
  from: string;
  to: string;
  /** Type colour on top of this field. Every pair is tuned to carry white. */
  ink: string;
}

const LOOKS: Record<string, CategoryLook> = {
  Data: { icon: LuDatabase, from: '#0b5ed7', to: '#6429e0', ink: '#ffffff' },
  Software: { icon: LuCode, from: '#7b2ff7', to: '#d6336c', ink: '#ffffff' },
  Web: { icon: LuGlobe, from: '#06a0bd', to: '#0b5ed7', ink: '#ffffff' },
  Analytics: { icon: LuChartLine, from: '#0f9d58', to: '#06a0bd', ink: '#ffffff' },
  Mobile: { icon: LuSmartphone, from: '#f06418', to: '#d6336c', ink: '#ffffff' },
  'Operations Research': {
    icon: LuBrainCircuit,
    from: '#c88a06',
    to: '#f06418',
    ink: '#ffffff',
  },

  Languages: { icon: LuCode, from: '#0b5ed7', to: '#6429e0', ink: '#ffffff' },
  'Data & ML': { icon: LuBrainCircuit, from: '#0f9d58', to: '#06a0bd', ink: '#ffffff' },
  Frontend: { icon: LuLayers, from: '#06a0bd', to: '#0b5ed7', ink: '#ffffff' },
  Backend: { icon: LuServer, from: '#7b2ff7', to: '#d6336c', ink: '#ffffff' },
  'Cloud & DevOps': { icon: LuCloud, from: '#f06418', to: '#d6336c', ink: '#ffffff' },
};

const FALLBACK: CategoryLook = {
  icon: LuLayers,
  from: '#4b5563',
  to: '#1f2937',
  ink: '#ffffff',
};

export function lookOf(category: string): CategoryLook {
  return LOOKS[category] ?? FALLBACK;
}

/** A category's field. One definition, so every tile agrees. */
export function fieldOf(category: string): string {
  const l = lookOf(category);
  return `linear-gradient(135deg, ${l.from} 0%, ${l.to} 100%)`;
}

/**
 * Three shelves, the way a streaming service groups a catalogue.
 *
 * One rail of twenty-one tiles says "a list"; three named shelves say what
 * kind of work there is. The groupings are chosen so no shelf is a stub --
 * Mobile and Operations Research have one project each and would be lonely
 * rows of their own.
 */
export const PROJECT_SHELVES: ReadonlyArray<{
  title: string;
  categories: readonly string[];
}> = [
  { title: 'Data & Analytics', categories: ['Data', 'Analytics'] },
  { title: 'Software & Mobile', categories: ['Software', 'Mobile'] },
  { title: 'Web & Research', categories: ['Web', 'Operations Research'] },
];
