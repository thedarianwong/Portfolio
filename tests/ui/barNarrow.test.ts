import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// At 320 px the three top-bar buttons (Back to court, Motion, Sound) used to run past the right edge. The fix is one
// media query that stops at 359 px, so 360 px and wider keep the rules they had. The fit itself is checked in a browser
// (artifacts/m5-d-ui/bar.mjs).
const css = readFileSync('src/ui/hall.css', 'utf8');

describe('the top bar at 320 to 359 px', () => {
  const block = /@media \(max-width: 359px\) \{([\s\S]*?)\n\}\n/.exec(css)?.[1] ?? '';
  it('has its own rule, only for the motion bar, with words of at least 14 px', () => {
    expect(block).toMatch(/#hall-bar \.back-to-court,\s*html\[data-mode='motion'\] #hall-bar \.hall-btn \{[^}]*font-size: 14px/);
    for (const sel of block.match(/^[^{}\n]+(?=\s*[,{]$)/gm) ?? []) expect(sel.trim()).toMatch(/^html\[data-mode='motion'\] #hall-bar/);
  });
  it('leaves the 360 px and wider rules as they were', () => {
    expect(css).toMatch(/@media \(max-width: 400px\) \{\s*html\[data-mode='motion'\] #hall-bar \{\s*gap: 6px;/);
    expect(css).toMatch(/padding: 0 var\(--s-3\)/);
  });
  it('keeps at least 6 px between the three buttons (M6-B)', () => {
    expect(block).toMatch(/gap: 6px/);
    expect(css).toMatch(/@media \(max-width: 400px\) \{\s*html\[data-mode='motion'\] #hall-bar \{\s*gap: 6px/);
  });
  it('does not shrink the 44 px height', () => {
    expect(block).not.toMatch(/height/);
  });
});
