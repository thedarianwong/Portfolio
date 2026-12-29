// The Press Conference's question and answers (M5-B2). The words and links live in one place: the page's own
// `section.press-question` (src/data/pages.ts). This file only restyles that block into a dock along the bottom
// (rooms/press.css) and adds what a dock needs: keys 1 to 3, first focus, and links that open where a visitor expects.
//   mailto:  opens the mail app, so it is left alone.
//   https:   opens in a new tab, with "(opens in a new tab)" for screen readers.
// Nothing here reads, builds or prints an address: the links are whatever the page holds, and nothing is logged.
export interface PressQuestion {
  /** Dress the block (always) and answer keys 1 to 3 (while `docked`). Safe to call on every render. */
  sync(docked: boolean): void;
  /** Focus on the first answer. False when there is none (the honest empty state). */
  focusFirst(): boolean;
}

const BLOCK = '.press-question';
const ANSWERS = '.press-question .answers a';
/** Keys 1 to 3 are the three answers; a fourth link, if the page ever has one, is reached with Tab. */
const KEYS = 3;

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

export function createPressQuestion(main: HTMLElement, signal?: AbortSignal): PressQuestion {
  let docked = false;

  const links = (): HTMLAnchorElement[] => [...main.querySelectorAll<HTMLAnchorElement>(ANSWERS)];

  function dress(): void {
    links().forEach((a, i) => {
      if (a.dataset['dressed'] !== undefined) return;
      a.dataset['dressed'] = '';
      const href = a.getAttribute('href') ?? '';
      if (href.startsWith('https://')) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        const note = document.createElement('span');
        note.className = 'sr-only';
        note.textContent = ' (opens in a new tab)';
        a.append(note);
      }
      if (i < KEYS) {
        a.setAttribute('aria-keyshortcuts', String(i + 1));
        // A key cap for the mouse and the eye; the link's name stays its words.
        const cap = document.createElement('span');
        cap.className = 'key';
        cap.setAttribute('aria-hidden', 'true');
        cap.textContent = String(i + 1);
        a.prepend(cap);
      }
    });
  }

  document.addEventListener(
    'keydown',
    (event) => {
      if (!docked || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!/^[1-9]$/.test(event.key) || isTyping(event.target)) return;
      const index = Number(event.key) - 1;
      const link = index < KEYS ? links()[index] : undefined;
      if (link === undefined) return;
      event.preventDefault();
      link.click();
    },
    { signal },
  );

  return {
    sync(next) {
      docked = next && main.querySelector(BLOCK) !== null;
      dress();
    },
    focusFirst() {
      const first = links()[0];
      if (first === undefined) return false;
      first.focus({ preventScroll: true });
      return true;
    },
  };
}
