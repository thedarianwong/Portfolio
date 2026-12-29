// PathApi (FR-10, FR-11): the front-door follow-through and the reveal as GSAP timelines with beat
// labels ending on `end`, the walk-ins (WALK_INS; a room without one stands on its end frame), turnTo() for
// the standing visitor's head, and back(), the way from a room to the court.
// Imports only src/types and gsap; the lead passes the scene in as a promise (FR-24, FR-19).
import { gsap } from 'gsap';
import type { CameraPose, CreatePaths, PathApi, PathDeps, PathId, PlaceId, RoomId } from '../types';
import { copyPose } from './damp';
import { createDirector, createGsapClock, type Clock, type DirectedScene } from './director';
import { buildFrontdoor, FRONTDOOR_BEATS, HOLD_SWAY } from './frontdoor';
import { DROP_LAND, PLACE_POSES, TALL_POSES } from './poses';
import { buildBack, isTall } from './_template';
import { buildEducation, buildEducationBack, EDUCATION_LIT } from './education';
import { buildProjects } from './projects';
import { buildResearch } from './research';
import { buildReveal } from './reveal';
import { playSwap, type SwapRun } from './swapRun';
import { labelsOf, LIT, makeState, poseChannels, type SwapTimeline, type Track } from './track';
import { createTurn } from './turn';
import { buildWork } from './work';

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
/** The rooms that have a walk-in. */
const WALK_INS = { projects: buildProjects, work: buildWork, research: buildResearch, education: buildEducation };
type WalkRoom = keyof typeof WALK_INS;
const isWalk = (id: PathId): id is WalkRoom => id in WALK_INS;

export const createPaths: CreatePaths = (deps) => createPathsWithClock(deps, createGsapClock(), windowAspect);

/** The stage fills the window. Read as a walk-in starts: turning the phone meanwhile changes nothing. */
const windowAspect = (): number => window.innerWidth / Math.max(1, window.innerHeight);

/** createPaths with an injectable frame clock (tests drive frames by hand). */
export function createPathsWithClock(deps: PathDeps, clock: Clock, aspect: () => number = () => 16 / 10): Required<PathApi> {
  const tracks: Record<TimelineId, Track> = {
    frontdoor: buildFrontdoor(deps.reducedMotion),
    reveal: buildReveal(deps.reducedMotion),
  };
  const walkIns = Object.fromEntries(
    Object.entries(WALK_INS).map(([room, build]) => [room, { wide: build(deps.reducedMotion), tall: build(deps.reducedMotion, true) }]),
  ) as Record<WalkRoom, { wide: SwapTimeline; tall: SwapTimeline }>;
  /** From the court's standing pose. */
  const walkIn = (room: WalkRoom): SwapTimeline => walkIns[room][isTall(aspect()) ? 'tall' : 'wide'];
  const director = createDirector({ frontDoor: deps.frontDoor, doorLayer: deps.doorLayer, clock });
  const turn = createTurn(director, deps.reducedMotion);
  const swayEase = gsap.parseEase(HOLD_SWAY.ease);
  const returnEase = gsap.parseEase(HOLD_SWAY.returnEase);

  let sceneState: 'pending' | 'ready' | 'failed' = 'pending';
  let run: Run | null = null;
  let scene: DirectedScene | null = null;
  /** A walk-in or a way back, while it plays. */
  let swap: SwapRun | null = null;
  /** The place this module last put on the scene; the lead places everything else. */
  let place: PlaceId = 'court';
  let goingBack = false;

  // Handled here at once, so a rejected scene is never an unhandled rejection.
  deps.scene.then(
    (ready: DirectedScene) => {
      sceneState = 'ready';
      scene = ready;
      director.attach(ready);
    },
    () => {
      sceneState = 'failed';
      // FR-19: end the intro cleanly; the lead falls back to simple mode on its own catch.
      finish(false);
    },
  );

  const endOf = (id: TimelineId): number => tracks[id].tl.labels.end as number;

  /** Ends the current run. jump = true lands every remaining timeline on `end`, or the turn on its goal, first. */
  function finish(jump: boolean): void {
    if (turn.active()) {
      if (jump) turn.land();
      else turn.stop();
      return;
    }
    if (swap !== null) {
      if (jump) swap.skip();
      else {
        swap.stop();
        swap = null;
      }
      return;
    }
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
    returnToCourt();
    return new Promise<void>((resolve) => {
      for (const id of ids) tracks[id].tl.time(0);
      run = { ids, index: 0, resolve, hold: 'before', holdTime: 0, returnFrom: 1 };
      const first = ids[0] as TimelineId;
      director.setDesired(tracks[first].state);
      director.snapAndApply();
      director.run(advance);
    });
  }

  /** Interrupted or replayed: the court must be the visible place again. */
  function returnToCourt(): void {
    if (place !== 'court') void show('court').catch(() => undefined);
  }

  function show(next: PlaceId): Promise<void> {
    place = next;
    return scene?.showPlace(next) ?? Promise.resolve();
  }

  function startSwap(timeline: SwapTimeline, id: PathId | null): Promise<void> {
    if (sceneState === 'failed') return Promise.resolve();
    goingBack = id === null;
    swap = playSwap(timeline, {
      director,
      scene: deps.scene,
      onPlace: (next) => (place = next),
      onBeat: id === null ? undefined : (label, skipped) => deps.onBeat?.(id, label, skipped),
    });
    return swap.done;
  }

  /**
   * A walk-in from where the visitor stands. A turn still running hands over its live view and its speed; the
   * first frame is what is on screen, which trails that a little, so the head never stops or jumps.
   */
  function walkFrom(room: WalkRoom, from?: CameraPose): SwapTimeline {
    const live = turn.live();
    if (live === null && from === undefined) return walkIn(room);
    const walk = WALK_INS[room](deps.reducedMotion, isTall(aspect()), live ?? { pose: copyPose(from as CameraPose) });
    if (live === null) return walk;
    const seen = poseChannels(director.actual());
    return { ...walk, sample: (t, side) => (t === 0 ? { ...walk.sample(t, side), ...seen } : walk.sample(t, side)) };
  }

  function stand(id: PathId, pose = endPose(id)): void {
    director.setDesired(makeState(pose, { door: 1, doorOpacity: 0, ...LIT }));
    director.snapAndApply();
  }

  /** `pose` is where the visitor stands; a turn still running knows better than the caller. `to` is where they land. */
  function back(from: RoomId, pose?: CameraPose, to: CameraPose = endPose('reveal')): Promise<void> {
    if (swap?.active() && goingBack) return swap.done;
    if (from === 'education') {
      // The rafters are part of the court: the move starts from the very frame on screen, wherever the moment was.
      const now = swap?.active() ? { ...swap.state(), ...poseChannels(director.actual()) } : makeState(pose ?? endPose(from), EDUCATION_LIT);
      finish(false);
      return startSwap(buildEducationBack(deps.reducedMotion, now, copyPose(to)), null);
    }
    if (isWalk(from)) {
      // Cut short before the swap, the visitor is still on the court: dim and rise from there.
      const now = swap?.active()
        ? { state: swap.state(), from: swap.side() === 'before' ? 'court' as const : from }
        : { state: makeState(turn.active() ? director.actual() : (pose ?? endPose(from)), LIT), from };
      finish(false);
      return startSwap(buildBack(deps.reducedMotion, now.from, now.state, copyPose(to)), null);
    }
    // The other rooms cut to the court until they get their walk-ins.
    finish(false);
    const shown = sceneState === 'failed' ? Promise.resolve() : show('court');
    stand('reveal', copyPose(to));
    return shown;
  }

  function endPose(id: PathId): CameraPose {
    if (id === 'frontdoor') return copyPose(deps.reducedMotion ? PLACE_POSES.court : DROP_LAND);
    if (id === 'reveal') return copyPose(PLACE_POSES.court);
    return copyPose((isTall(aspect()) ? TALL_POSES[id] : undefined) ?? PLACE_POSES[id]);
  }

  function labels(id: PathId): string[] {
    if (isWalk(id)) return labelsOf(walkIn(id).tl);
    return isTimeline(id) ? labelsOf(tracks[id].tl) : ['end'];
  }

  return {
    play(id, from) {
      if (isTimeline(id)) return start([id]);
      if (isWalk(id)) {
        const walk = walkFrom(id, from);
        finish(false);
        returnToCourt();
        return startSwap(walk, id);
      }
      finish(false);
      // The other rooms stand on their end frame until they get their walk-ins.
      stand(id);
      return Promise.resolve();
    },
    playIntro() {
      return start(['frontdoor', 'reveal']);
    },
    seek(id, label) {
      const names = labels(id);
      if (!names.includes(label)) throw new Error(`paths: no label "${label}" on "${id}" (${names.join(', ')})`);
      finish(false);
      if (isWalk(id)) {
        const walk = walkIn(id);
        const at = walk.tl.labels[label] as number;
        const side = at < walk.swapAt ? 'before' : 'after';
        director.setDesired(walk.sample(at, side));
        director.snapAndApply();
        if (walk.stays) returnToCourt();
        else void show(side === 'before' ? walk.from : walk.to).catch(() => undefined);
        return;
      }
      if (isTimeline(id)) {
        const track = tracks[id];
        track.tl.time(track.tl.labels[label] as number);
        director.setDesired(track.state);
        director.snapAndApply();
        returnToCourt();
        return;
      }
      stand(id);
    },
    skipToEnd() {
      finish(true);
    },
    turnTo(to, from, way) {
      // Nothing to turn on the way in or out: the press that skips a walk-in must not also turn.
      if (sceneState === 'failed' || run !== null || swap?.active()) return Promise.resolve();
      return turn.to(to, from, way);
    },
    back,
    endPose,
    labels,
  };
}

