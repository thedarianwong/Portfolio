// Exhibit content model: one entry per exhibit, mirroring the PRD "Exhibit fields" table.

/** Places reached from the court. The court itself is a place, not a RoomId. */
export type RoomId = 'projects' | 'work' | 'research' | 'education' | 'personal' | 'press';

/** Hall of Fame frames (projects only). */
export type Category = 'real-consumers' | 'data' | 'software';

/** Locker room walls (work only). */
export type Wall = 'work' | 'captain';

/** The fixed, honest status list (PRD "Status list"). The runtime list lives in src/data/schema.ts. */
export type Status =
  | 'Concept'
  | 'Brainstorm'
  | 'Scoped'
  | 'Planning'
  | 'Study'
  | 'Shipped'
  | 'Live'
  | 'Current'
  | 'Past'
  | 'Graduated'
  | 'Transferred';

export interface ExhibitLinks {
  repo?: string;
  demo?: string;
  writeup?: string;
}

export interface Exhibit {
  /** Unique; also the URL slug. */
  id: string;
  room: RoomId;
  /** Projects only. */
  category?: Category;
  /** Locker room only. */
  wall?: Wall;
  /** Captain's wall only: Darian led the group. Not shown since M5 (Darian 2026-12-26: no "C"). */
  captain?: boolean;
  /** Locker room only: file name in public/assets/work/, e.g. "bci.png". None: a blank spot. */
  logo?: string;
  /** Locker Room: jersey and plate colour. The Retirement: jersey colour. "#RRGGBB". None: a neutral jersey and plate. */
  jersey?: string;
  /** Locker Room: second colour, for the jersey's trim and the plate's edge. The Retirement: trim, letters and number. "#RRGGBB". None: cream. */
  trim?: string;
  /** Locker Room: the name on the plate when `org` is too long for one line, e.g. "SFU MSSC". The page keeps the full name. */
  shortName?: string;
  /** The Retirement only: across the chest, e.g. "SFU". */
  lettering?: string;
  /** The Retirement only: the big number under it, e.g. "26". The highest hangs in the middle. */
  number?: string;
  /** Year or range, e.g. "2024–25". */
  year: string;
  title: string;
  /** Optional: no status means no chip (e.g. the rookie jersey). */
  status?: Status;
  role?: string;
  org?: string;
  /** One sentence. */
  oneLine: string;
  links: ExhibitLinks;
  /** Cross-links by exhibit id. */
  seeAlso: string[];
  /** Locker shelf; empty for now. */
  highlights: string[];
  /** Fact "Built with" (M5-D). Left out of the page when absent. */
  builtWith?: string;
  /** Fact "Result" (M5-D). Left out of the page when absent. */
  result?: string;
}
