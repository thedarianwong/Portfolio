// The front-door chunk. The lead loads it only through import(). It imports nothing but src/types
// and its own files (no 3D, no tween library), so the shot is playable before the court arrives.
export { createFrontDoor } from './frontdoor';
export { decideShot, SHOT_TUNING } from './outcome';
