// Shoot Around's icons, the part the room itself needs: the accent of each and the short move each makes as the ball passes.
// The drawings are in shootDraw.ts, which comes in with the names (shootNames.ts). No brands, characters or tickers. No three.js.

export interface IconMove {
  /** Radians the icon is turned about its middle. */
  rot: number;
  /** Up, as a share of the icon's height. */
  dy: number;
  /** Stretch across (brackets snapping apart). */
  sx: number;
  /** Brightness factor (a shutter blink, a twinkle). */
  blink: number;
  /** How much of the icon is drawn, from the bottom up (1: all). */
  mask: number;
}

const clamp = (k: number): number => Math.min(1, Math.max(0, k));
const ease = (k: number): number => 1 - (1 - clamp(k)) ** 3;
const bump = (k: number, at: number, width: number): number => Math.max(0, 1 - Math.abs(k - at) / width);
const REST: IconMove = { rot: 0, dy: 0, sx: 1, blink: 1, mask: 1 };
const at = (m: Partial<IconMove>): IconMove => ({ ...REST, ...m });

/** The accent of each icon, one each. */
export const ICON_COLOURS: Record<string, string> = {
  basketball: '#e5793a',
  badminton: '#3fa08c',
  volleyball: '#e0a02c',
  'photography-videography': '#3a8fc4',
  'building-projects': '#5a74bc',
  'stock-market': '#3c9a68',
  'shows-and-anime': '#d8607a',
};
export const FALLBACK_COLOUR = '#ffb870';
export const colourOf = (id: string): string => ICON_COLOURS[id] ?? FALLBACK_COLOUR;

/** The move of icon `id` while the flash runs: `k` is 0 as the ball passes and 1 when the flash is over. At 0 and 1 it rests. */
export function iconMove(id: string, k: number): IconMove {
  const f = clamp(k);
  if (f <= 0 || f >= 1) return at({});
  switch (id) {
    case 'basketball':
      return at({ rot: (Math.PI / 2) * (1 - ease(f)) * -1 });
    case 'badminton':
      return at({ rot: 0.4 * Math.sin(Math.PI * f), dy: -0.06 * Math.sin(Math.PI * f) });
    case 'volleyball':
      return at({ dy: 0.14 * 4 * f * (1 - f) });
    case 'photography-videography':
      return at({ blink: 1 - 0.9 * bump(f, 0.5, 0.18) });
    case 'building-projects':
      return at({ sx: 1 - 0.2 * (1 - ease(f)) + 0.06 * Math.sin(Math.PI * f), dy: -0.05 * (1 - ease(f)) });
    case 'stock-market':
      return at({ mask: ease(f) });
    case 'shows-and-anime':
      return at({ blink: 1 + 0.7 * Math.abs(Math.sin(4 * Math.PI * f)) * (1 - f) });
    default:
      return at({});
  }
}
