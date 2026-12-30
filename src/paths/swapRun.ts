// Plays a SwapTimeline: the playhead follows the frame clock to the black, waits there until the other
// place is on, then plays on. A skip goes black, swaps and lands on `end`. The place never changes
// before a black frame has been on screen (SceneApi.showPlace draws nothing until it resolves). A timeline
// that stays in one place loads nothing; with `swapAt` 0 it has no black, and a skip lands on `end` at once.
import type { PlaceId } from '../types';
import type { DirectedScene, Director } from './director';
import { BLACK, labelsOf, SPOTS_OUT, type PathState, type SwapTimeline } from './track';

/** Frames that must be black before a swap: the first may reach the scene after it drew that frame. */
const BLACK_FRAMES = 2;

/** Every light a frame can have. */
const OUT = { ...BLACK, ...SPOTS_OUT };
const isBlack = (state: PathState): boolean => (Object.keys(OUT) as Array<keyof PathState>).every((k) => state[k] === 0);

export interface SwapRunDeps {
  director: Director;
  /** Resolves with the scene; the run holds on its first frame until then. */
  scene: Promise<DirectedScene>;
  /** The place the scene is on or on its way to. */
  onPlace(place: PlaceId): void;
  onBeat?: (label: string, skipped: boolean) => void;
}

export interface SwapRun {
  readonly timeline: SwapTimeline;
  /** Resolves on `end` or stop(); rejects when the place could not be loaded, retry included. */
  readonly done: Promise<void>;
  active(): boolean;
  side(): 'before' | 'after';
  /** What is on screen: the last camera and light state sent to the director. */
  state(): PathState;
  skip(): void;
  /** Stops where it is. The caller puts the scene in its next state. */
  stop(): void;
}

export function playSwap(timeline: SwapTimeline, { director, scene, onPlace, onBeat }: SwapRunDeps): SwapRun {
  const { tl, swapAt, blackUntil, to, stays = false } = timeline;
  const end = tl.labels.end as number;
  const beats = labelsOf(tl).map((label) => ({ label, at: tl.labels[label] as number }));
  let now = 0;
  let side: 'before' | 'after' = swapAt > 0 ? 'before' : 'after';
  /** `play` follows the clock, `black` waits for BLACK_FRAMES, `swap` waits for the scene. */
  let phase: 'play' | 'black' | 'swap' | 'over' = 'play';
  let skipping = false;
  let blackFrames = 0;
  /** When the wait for the swap began (ms). Real time: a compile blocks the frames that would count it. */
  let blackSince = 0;
  let nextBeat = 0;
  let shown = timeline.sample(0, side);
  let live: DirectedScene | null = null;
  let retried = false;
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const done = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  const over = (): boolean => phase === 'over';

  function stop(): void {
    if (over()) return;
    phase = 'over';
    director.stop();
    resolve();
  }

  /** Runs a loading step again once; the whole run has one retry. */
  async function once(step: () => Promise<void>): Promise<void> {
    try {
      await step();
    } catch (error) {
      if (retried || over()) throw error;
      retried = true;
      await step();
    }
  }

  // Loading starts with the first frame, so the black is as short as it can be.
  const loaded = scene.then(async (s) => {
    live = s;
    if (!over() && !stays) await once(() => s.prepareRoom(to));
  });
  // Reported at the swap; until then it is not an unhandled rejection.
  loaded.catch(() => undefined);

  /** Shows the timeline at `now` and counts how long the screen has been black. */
  function show(): void {
    shown = timeline.sample(now, side);
    blackFrames = isBlack(shown) ? blackFrames + 1 : 0;
    director.setDesired(shown);
  }

  /** The same with no smoothing: starts, cuts and the end frame are exact. */
  function snap(): void {
    show();
    director.snapAndApply();
  }

  function snapBlack(at: number, on: 'before' | 'after'): void {
    shown = { ...timeline.sample(at, on), ...OUT };
    director.setDesired(shown);
    director.snapAndApply();
  }

  async function swap(): Promise<void> {
    phase = 'swap';
    blackSince = performance.now();
    // The camera is already in place for the first frame of the next place, every light still at 0.
    snapBlack(swapAt, 'after');
    try {
      if (!stays) await loaded;
      if (over()) return;
      let first = true;
      if (!stays) await once(async () => {
        // The retry loads the room again too.
        if (!first) await live?.prepareRoom(to);
        first = false;
        if (over()) return;
        onPlace(to);
        await live?.showPlace(to);
      });
    } catch (error) {
      if (over()) return;
      phase = 'over';
      director.stop();
      reject(error);
      return;
    }
    if (over()) return;
    side = 'after';
    now = Math.min(blackUntil, swapAt + (performance.now() - blackSince) / 1000);
    if (skipping) {
      land();
      return;
    }
    phase = 'play';
    snap();
  }

  function land(): void {
    now = end;
    snap();
    stop();
  }

  function announce(until: number): void {
    for (let b = beats[nextBeat]; b !== undefined && b.at <= until; b = beats[nextBeat]) {
      nextBeat++;
      onBeat?.(b.label, false);
      // A listener may skip or stop the run.
      if (over() || skipping) return;
    }
  }

  function advance(dt: number): void {
    if (live === null) return;
    if (phase === 'black') {
      if (++blackFrames >= BLACK_FRAMES) void swap();
      return;
    }
    if (phase !== 'play') return;
    const next = now + dt;
    if (side === 'before' && next >= swapAt) {
      announce(swapAt);
      if (over() || skipping) return;
      now = swapAt;
      phase = 'black';
      show();
      if (blackFrames >= BLACK_FRAMES) void swap();
      return;
    }
    announce(Math.min(next, end));
    if (over() || skipping) return;
    if (next >= end) {
      land();
      return;
    }
    now = next;
    show();
  }

  snap();
  director.run(advance);

  return {
    timeline,
    done,
    active: () => !over(),
    side: () => side,
    state: () => shown,
    skip() {
      if (over() || skipping) return;
      skipping = true;
      if (nextBeat < beats.length) onBeat?.('end', true);
      if (over()) return;
      if (side === 'after') {
        land();
        return;
      }
      if (phase === 'play') {
        phase = 'black';
        snapBlack(now, 'before');
      }
    },
    stop,
  };
}
