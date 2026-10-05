import { ACT_COUNT, ACT_SECONDS, TOTAL_ACT_SECONDS } from './acts';

// Timing. Each act owns a fixed 4-second slot of the master timeline, so the
// timeline's length is derived from how many acts there are. Hardcoding a
// count here is what let the act list and the formation-weight array disagree
// -- the last act had no weight slot and its field never activated.
export const FPS = 60;
export const SHOT_COUNT = ACT_COUNT;
export const SHOT_SECONDS = ACT_SECONDS;
export const TOTAL_SECONDS = TOTAL_ACT_SECONDS;
export const TOTAL_FRAMES = TOTAL_SECONDS * FPS;

// Shot-local beat offsets, in seconds. LAND_A and LAND_B are the two frames
// that matter in every shot; everything else is travel.
export const MORPH_END = 0.8;
export const SETTLE_END = 1.4;
export const LAND_A = 1.4;
export const LAND_B = 2.4;
export const HOLD_END = 3.4;
export const EXIT_START = 3.4;

// Scroll.
export const SCROLL_VH = 700;

// Particles.
export const SEED = 20260604;
export const MOBILE_BREAKPOINT = 760;
export const PARTICLES_DESKTOP = 2000;
export const PARTICLES_MOBILE = 1200;

// Per-particle morph stagger: progress = (m - dl * MORPH_STAGGER) / (1 - MORPH_STAGGER).
// Makes the cloud reform as a wave instead of all at once.
export const MORPH_STAGGER = 0.35;
