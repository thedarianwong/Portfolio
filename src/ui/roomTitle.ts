// The Japanese title of the place, low on the right (M6-B). Motion mode only, and only when the place is at rest: the
// court and a room. CSS fades it out while a pop-up, the phone menu or a walk-in is on screen (hall.css, "Room title").
// Decorative: aria-hidden, lang="ja", no pointer events.
import type { HallState, Mode } from '../types';
import { JA_TITLES } from './roomWords';

export interface RoomTitle {
  /** Shows the title of `place` when the state is at rest in motion mode; removes it otherwise. */
  sync(state: HallState, mode: Mode, place: string): void;
  destroy(): void;
}

export function createRoomTitle(stage: HTMLElement): RoomTitle {
  const el = document.createElement('div');
  el.className = 'room-title';
  el.lang = 'ja';
  el.setAttribute('aria-hidden', 'true');
  el.dataset['on'] = 'false';
  const main = document.createElement('b');
  const sub = document.createElement('span');
  el.append(main, sub);
  stage.append(el);

  return {
    sync(state, mode, place) {
      const words = JA_TITLES[place];
      const rest = mode === 'motion' && (state.name === 'court' || state.name === 'room' || state.name === 'exhibit');
      if (!rest || words === undefined) {
        el.dataset['on'] = 'false';
        return;
      }
      main.textContent = words.main;
      sub.textContent = words.sub;
      el.dataset['place'] = place;
      el.dataset['on'] = 'true';
    },
    destroy: () => el.remove(),
  };
}
