import type { Exhibit } from './exhibit';
import type { Palettes } from './palette';
import type { PlaceId } from './scene';

/** One prerendered route. The in-app panels show the same HTML (m2-c-content). */
export interface PageHtml {
  /** Normalised, no trailing slash; '/' is the front door. */
  route: string;
  /** Full <title> text, e.g. "Film room | Hall of Fame". */
  title: string;
  room: PlaceId;
  /** Inner HTML of <header id="hall-bar">. */
  bar: string;
  /** Inner HTML of <main id="simple">. */
  body: string;
}

export interface HallContent {
  exhibits: readonly Exhibit[];
  palettes: Palettes;
  /** Every prerendered route. */
  routes(): readonly string[];
  /** The same HTML the prerender writes for that route; null if the route is unknown. Lazy. */
  page(route: string): Promise<PageHtml | null>;
}
