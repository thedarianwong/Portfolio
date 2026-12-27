// The Walk of Fame walk-in, "The Induction" (docs/walkins/walk-of-fame/treatment.md), on the shared
// pattern (_template.ts). Only its shots, its light cues and its numbers (WALK_TUNING.projects).
import { buildWalkIn } from './_template';
import { WALK_TUNING } from './tuning';

const T = WALK_TUNING.projects;
const { hit, glide, crown, tall, reduced } = T;

const walk = buildWalkIn({
  room: 'projects',
  timing: { ...T, beats: [['hit', hit.duration], ['glide', glide.duration], ['crown', crown.duration]] },
  fromZ: hit.fromZ,
  settle: { beat: 'crown', at: crown.settle },
  end: T.end,
  shots: {
    wide: { ease: glide.ease, lookHeight: hit.lookHeight, look: { beat: 'glide', ...glide.look } },
    tall: { ease: tall.ease, runIn: tall.runIn, lookHeight: tall.lookHeight, look: { beat: 'glide', ...tall.look }, lens: { beat: 'glide', ...tall.lens } },
  },
  // room:spot:1 is the left frame, 2 the right one, 3 the centre (scene-dev's frameSlots).
  cues: [
    { light: 'room:key', beat: 'hit', ...hit.key },
    { light: 'room:rise', beat: 'hit', ...hit.rise },
    { light: 'room:drape', beat: 'hit', ...hit.drape },
    { light: 'room:fill', beat: 'hit', ...hit.fill },
    { light: 'room:spot:1', beat: 'glide', ...glide.left },
    { light: 'room:spot:2', beat: 'glide', ...glide.right },
    { light: 'room:spot:3', beat: 'crown', ...crown.centre },
    { light: 'room:fill', beat: 'crown', ...crown.fill },
  ],
  // The court fades out, the hall's lights come up in the same order. The banners already hang.
  reduced: {
    ...reduced,
    still: ['room:drape'],
    cues: [
      { light: 'room:key', beat: 'hit', at: 0, ...reduced.key },
      { light: 'room:rise', beat: 'hit', at: reduced.key.duration / 2, ...reduced.rise },
      { light: 'room:fill', beat: 'hit', at: 0, ...reduced.fill },
      { light: 'room:spot:1', beat: 'glide', at: 0, ...reduced.spot },
      { light: 'room:spot:2', beat: 'glide', at: reduced.spot.duration / 2, ...reduced.spot },
      { light: 'room:spot:3', beat: 'crown', at: 0, ...reduced.spot },
    ],
  },
});

export const buildProjects = walk.build;
export const WALK_BEATS = walk.beats as Readonly<Record<'turn' | 'pull' | 'tunnel' | 'hold' | 'hit' | 'glide' | 'crown' | 'end', number>>;
/** When the hall takes the court's place. */
export const WALK_SWAP = walk.swapAt;
