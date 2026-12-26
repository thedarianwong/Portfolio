// The reveal (PRD Storyboard 2, about 3 s): the arena wakes bank by bank, the ribbons follow, then
// the stands fill, while the camera backpedals from the ball, looks up early to catch the banks
// and swings round to the standing pose. Every number is in REVEAL_TUNING (tuning.ts).
import { COURT_POSE, DROP_LAND } from './poses';
import { createTrack, DARK, makeState, poseChannels, type Channel, type Track } from './track';
import { REVEAL_TUNING } from './tuning';

const T = REVEAL_TUNING.reveal;

/** Beat times in seconds; the reveal runs 3.00 s (spec: 2.6 to 3.4 s). */
export const REVEAL_BEATS = T.beats;
export const FLICKER = T.flicker;

const HOUSE: Channel[] = ['house1', 'house2', 'house3', 'house4'];
const SIGNS: Array<[keyof typeof REVEAL_BEATS, Channel]> = [
  ['sign-projects', 'signProjects'],
  ['sign-work', 'signWork'],
  ['sign-research', 'signResearch'],
  ['sign-press', 'signPress'],
];

export function buildReveal(reducedMotion: boolean): Track {
  const b = REVEAL_BEATS;
  // Reduced motion: the camera stands at the end pose throughout; only the lights change.
  const track = createTrack(makeState(reducedMotion ? COURT_POSE : DROP_LAND, { ...DARK, door: reducedMotion ? 0 : 1, doorOpacity: 0 }));
  for (const [name, at] of Object.entries(b)) if (name !== 'end') track.label(name, at);

  if (!reducedMotion) {
    const { px, py, pz, tx, ty, tz, fov } = poseChannels(COURT_POSE);
    track.to(T.position.at, { px, py, pz }, T.position.duration, T.position.ease);
    const up = T.lookUp.target;
    track.to(T.lookUp.at, { tx: up.x, ty: up.y, tz: up.z }, T.lookUp.duration, T.lookUp.ease);
    track.to(T.settle.at, { tx, ty, tz }, T.settle.duration, T.settle.ease);
    track.to(T.lens.at, { fov }, T.lens.duration, T.lens.ease);
  }
  HOUSE.forEach((ch, i) => track.to(b.house + i * T.house.stagger, { [ch]: 1 }, T.house.duration, T.house.ease));
  track.to(T.crowd.at, { crowd: 1 }, T.crowd.duration, T.crowd.ease);
  if (reducedMotion) track.to(b.jumbotron, { jumbotron: 1 }, T.reducedJumbotron.duration, T.reducedJumbotron.ease);
  else for (const s of T.flicker) track.to(b.jumbotron + s.at, { jumbotron: s.level }, s.duration, s.ease);
  track.to(b.rafters, { rafters: 1 }, T.rafters.duration, T.rafters.ease);
  for (const [label, ch] of SIGNS) track.to(b[label], { [ch]: 1 }, T.sign.duration, T.sign.ease);
  track.end(b.end);
  return track;
}
