// The facts box (M5-D, spec section 4). The page holds `<dl class="facts">` with one `<div data-fact="year|status|kind|
// role|built-with|result">` per fact that has a value; the words are all from content. This file only adds each fact's
// icon, an inline SVG picked by `data-fact`, hidden from screen readers. A fact with no icon here keeps its words only.
// Nothing is invented: a fact the page does not hold is not shown.
const NS = 'http://www.w3.org/2000/svg';

/** 26 x 26 line icons: the paths of the approved mockup. */
const ICONS: Record<string, string[]> = {
  year: ['M4 6h18v16H4z', 'M4 11h18M9 3v5M17 3v5'],
  status: ['M22 13a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', 'm9 13 3 3 5-6'],
  kind: ['M5 21V13M11 21V8M17 21v-6M22 21V4M3 21h21'],
  role: ['M17.5 8a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0z', 'M4 22c1-6 5-8 9-8s8 2 9 8'],
  'built-with': ['m9 8-6 5 6 5M17 8l6 5-6 5M15 5l-4 16'],
  result: ['M8 4h10v6a5 5 0 0 1-10 0zM8 6H4c0 4 2 5 4 5M18 6h4c0 4-2 5-4 5M13 15v4M8 22h10'],
};

/** Adds the icon to each fact that has none yet. Safe to run again. */
export function enhanceFacts(root: ParentNode): void {
  for (const fact of root.querySelectorAll<HTMLElement>('.facts > [data-fact]')) {
    if (fact.querySelector(':scope > svg') !== null) continue;
    const paths = ICONS[fact.dataset['fact'] ?? ''];
    if (paths === undefined) continue;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 26 26');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    for (const d of paths) {
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', d);
      svg.append(path);
    }
    fact.prepend(svg);
  }
}
