// PathApi (FR-10, FR-11): the front-door follow-through and the reveal as GSAP timelines with beat
// labels ending on `end`. Room ids have no timeline until M4: they stand on their M2 end frames.
// Imports only src/types and gsap; the lead passes the scene in as a promise (FR-24, FR-19).
import { gsap } from 'gsap';
import type { CameraPose, CreatePaths, PathApi, PathDeps, PathId, RoomId } from '../types';
import { copyPose } from './damp';
import { createDirector, createGsapClock, type Clock, type DirectedScene } from './director';
import { buildFrontdoor, FRONTDOOR_BEATS, HOLD_SWAY } from './frontdoor';
import { DROP_LAND, PLACE_POSES } from './poses';
import { buildReveal } from './reveal';
import { labelsOf, LIT, makeState, type Track } from './track';

type TimelineId = 'frontdoor' | 'reveal';

interface Run {
  ids: TimelineId[];
  index: number;
  resolve: () => void;
  /** Hold state on the front door: waiting sways the net, returning eases it back to p = 1. */
  hold: 'before' | 'waiting' | 'returning' | 'done';
  holdTime: number;
  returnFrom: number;
}

const isTimeline = (id: PathId): id is TimelineId => id === 'frontdoor' || id === 'reveal';

export const createPaths: CreatePaths = (deps) => createPathsWithClock(deps, createGsapClock());

/** createPaths with an injectable frame clock (tests drive frames by hand). */
export function createPathsWithClock(deps: PathDeps, clock: Clock): PathApi {
  const tracks: Record<TimelineId, Track> = {
    frontdoor: buildFrontdoor(deps.reducedMotion),
    reveal: buildReveal(deps.reducedMotion),
  };
  const director = createDirector({ frontDoor: deps.frontDoor, doorLayer: deps.doorLayer, clock });
  const swayEase = gsap.parseEase(HOLD_SWAY.ease);
  const returnEase = gsap.parseEase(HOLD_SWAY.returnEase);

  let sceneState: 'pending' | 'ready' | 'failed' = 'pending';
  let run: Run | null = null;

  // Handled here at once, so a rejected scene is never an unhandled rejection.
  deps.scene.then(
    (scene: DirectedScene) => {
      sceneState = 'ready';
      director.attach(scene);
    },
    () => {
      sceneState = 'failed';
      // FR-19: end the intro cleanly; the lead falls back to simple mode on its own catch.
      finish(false);
    },
  );

  const endOf = (id: TimelineId): number => tracks[id].tl.labels.end as number;

  /** Ends the current run. jump = true lands every remaining timeline on `end` first. */
  function finish(jump: boolean): void {
    const r = run;
    if (!r) return;
    run = null;
    director.stop();
    if (jump) {
      const rest = r.ids.slice(r.index);
      for (const id of rest) tracks[id].tl.time(endOf(id));
      director.setDesired(tracks[rest.at(-1) ?? 'reveal'].state);
      director.snapAndApply();
    }
    r.resolve();
  }

  function swayAt(t: number): number {
    const half = HOLD_SWAY.half;
    const cycle = Math.floor(t / half);
    const local = (t - cycle * half) / half;
    const k = cycle % 2 === 0 ? local : 1 - local;
    return 1 - HOLD_SWAY.depth * swayEase(k);
  }

  function advance(dt: number): void {
    const r = run;
    if (!r) return;
    let left = dt;
    for (;;) {
      const id = r.ids[r.index] as TimelineId;
      const track = tracks[id];
      const now = track.tl.time();
      let override: number | undefined;

      if (id === 'frontdoor' && r.hold !== 'done') {
        const holdAt = FRONTDOOR_BEATS.hold;
        if (r.hold === 'before' && now + left >= holdAt) {
          if (sceneState === 'ready') r.hold = 'done';
          else {
            left -= Math.max(0, holdAt - now);
            track.tl.time(holdAt);
            r.hold = 'waiting';
            r.holdTime = 0;
          }
        }
        if (r.hold === 'waiting') {
          r.holdTime += left;
          left = 0;
          override = swayAt(r.holdTime);
          if (sceneState === 'ready') {
            r.hold = 'returning';
            r.returnFrom = override;
            r.holdTime = 0;
          }
        } else if (r.hold === 'returning') {
          r.holdTime += left;
          const k = Math.min(1, r.holdTime / HOLD_SWAY.returnS);
          override = r.returnFrom + (1 - r.returnFrom) * returnEase(k);
          if (k >= 1) {
            r.hold = 'done';
            left = r.holdTime - HOLD_SWAY.returnS;
            override = undefined;
          } else left = 0;
        }
        if (r.hold !== 'done' && r.hold !== 'before') {
          director.setDesired(track.state, override);
          return;
        }
      }

      const end = endOf(id);
      const next = now + left;
      if (next < end) {
        track.tl.time(next);
        director.setDesired(track.state);
        return;
      }
      // This timeline is done: carry the leftover into the next one, or finish on `end`.
      left = next - end;
      if (r.index + 1 >= r.ids.length) {
        finish(true);
        return;
      }
      track.tl.time(end);
      r.index++;
      tracks[r.ids[r.index] as TimelineId].tl.time(0);
    }
  }

  function start(ids: TimelineId[]): Promise<void> {
    finish(false);
    if (sceneState === 'failed') return Promise.resolve();
    return new Promise<void>((resolve) => {
      for (const id of ids) tracks[id].tl.time(0);
      run = { ids, index: 0, resolve, hold: 'before', holdTime: 0, returnFrom: 1 };
      const first = ids[0] as TimelineId;
      director.setDesired(tracks[first].state);
      director.snapAndApply();
      director.run(advance);
    });
  }

  function endPose(id: PathId): CameraPose {
    if (id === 'frontdoor') return copyPose(deps.reducedMotion ? PLACE_POSES.court : DROP_LAND);
    if (id === 'reveal') return copyPose(PLACE_POSES.court);
    return copyPose(PLACE_POSES[id as RoomId]);
  }

  function labels(id: PathId): string[] {
    return isTimeline(id) ? labelsOf(tracks[id].tl) : ['end'];
  }

  return {
    play(id) {
      if (isTimeline(id)) return start([id]);
      finish(false);
      // Rooms stand on their M2 end frame until M4 adds walk-ins.
      director.setDesired(makeState(PLACE_POSES[id], { door: 1, doorOpacity: 0, ...LIT }));
      director.snapAndApply();
      return Promise.resolve();
    },
    playIntro() {
      return start(['frontdoor', 'reveal']);
    },
    seek(id, label) {
      const names = labels(id);
      if (!names.includes(label)) throw new Error(`paths: no label "${label}" on "${id}" (${names.join(', ')})`);
      finish(false);
      if (isTimeline(id)) {
        const track = tracks[id];
        track.tl.time(track.tl.labels[label] as number);
        director.setDesired(track.state);
      } else {
        director.setDesired(makeState(PLACE_POSES[id], { door: 1, doorOpacity: 0, ...LIT }));
      }
      director.snapAndApply();
    },
    skipToEnd() {
      finish(true);
    },
    endPose,
    labels,
  };
}

