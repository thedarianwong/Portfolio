export type AdTheme = 'light' | 'dark';

export const THEME_KEY = 'dw-hero-theme';

export interface FieldColor {
  id: string;
  /** For DOM use -- resolves through globals.css and follows data-theme. */
  cssVar: string;
  /** Literal values, because canvas cannot read CSS custom properties. */
  light: string;
  dark: string;
}

/**
 * The ad's colour fields. Saturated fields are near-identical across themes --
 * only lifted slightly in dark so they don't sink into a black paper -- which
 * is what keeps the beat cuts reading the same way in both.
 *
 * Keep in sync with the --ad-* block in src/app/globals.css.
 */
export const FIELDS: Record<string, FieldColor> = {
  paper: { id: 'paper', cssVar: 'var(--ad-paper)', light: '#f2f0eb', dark: '#0e0e0e' },
  red: { id: 'red', cssVar: 'var(--ad-red)', light: '#c8281b', dark: '#e03527' },
  blue: { id: 'blue', cssVar: 'var(--ad-blue)', light: '#1b3fe0', dark: '#3357ff' },
  amber: { id: 'amber', cssVar: 'var(--ad-amber)', light: '#e2a014', dark: '#f0b22a' },
  green: { id: 'green', cssVar: 'var(--ad-green)', light: '#0b7a52', dark: '#11a06c' },
};

/**
 * Field per beat, in scroll order: HOOK, PROBLEM, PRODUCT, SPECS, PROOF, CLOSE.
 * Paper bookends keep the loud colour in the middle, so five saturated cuts in
 * 24s read as an ad rather than as a toy.
 */
export const BEAT_FIELDS: readonly string[] = [
  'paper',
  'red',
  'blue',
  'amber',
  'green',
  'paper',
];

export function fieldHex(id: string, theme: AdTheme): string {
  const field = FIELDS[id] ?? FIELDS.paper;
  return theme === 'dark' ? field.dark : field.light;
}

export function paperHex(theme: AdTheme): string {
  return fieldHex('paper', theme);
}

export function inkHex(theme: AdTheme): string {
  // Ink is paper inverted -- the two swap wholesale between themes.
  return theme === 'dark' ? FIELDS.paper.light : FIELDS.paper.dark;
}

/**
 * Type sitting on a saturated field is always light, in both themes. Using ink
 * here would make captions vanish against red and blue in light mode.
 */
export function onFieldHex(): string {
  return FIELDS.paper.light;
}

export function resolveTheme(stored: string | null, prefersDark: boolean): AdTheme {
  if (stored === 'light' || stored === 'dark') return stored;
  return prefersDark ? 'dark' : 'light';
}
