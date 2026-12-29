// The content facade the app and the prerender share (m2-c-content). Eager: exhibit data, palettes and the
// route list. Lazy: pages.ts (renderers, marked) and stories.ts (markdown), loaded on the first page() call.
import type { Exhibit, HallContent, PageHtml } from '../types';
import { EXHIBITS } from './exhibits';
import { PALETTES } from './palettes';
import { exhibitPath, normaliseRoute, routes } from './routes';

// The scene's labels come from here, so main.ts imports them from this facade (not from schema.ts). Both are plain
// constants; the validation code in schema.ts is tree-shaken out of the entry unless something in the entry calls it.
export { HALL_OF, ROOM_NAMES } from './schema';
// The Press Conference question and answers (M5-B2). Same route as the names: the entry imports them from here.
export { CONTACT, linkedAnswers, validateContact } from './contact';
export type { Contact, ContactAnswer } from './contact';

export function createContent(): HallContent {
  const exhibits: readonly Exhibit[] = EXHIBITS;
  return {
    exhibits,
    palettes: PALETTES,
    routes: () => routes(exhibits),
    async page(route: string): Promise<PageHtml | null> {
      const normalised = normaliseRoute(route);
      const stories = new Map<string, string>();
      const exhibit = exhibits.find((e) => exhibitPath(e) === normalised);
      if (exhibit) {
        const [{ loadStory }, pages] = await Promise.all([import('./stories'), import('./pages')]);
        const markdown = await loadStory(exhibit.id);
        if (markdown !== null) stories.set(exhibit.id, markdown);
        return pages.renderPage(normalised, exhibits, stories);
      }
      if (!routes(exhibits).includes(normalised)) return null;
      const pages = await import('./pages');
      return pages.renderPage(normalised, exhibits, stories);
    },
  };
}
