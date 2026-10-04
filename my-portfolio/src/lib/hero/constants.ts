// Timing. The 24s / 6-shot / 4s grid is fixed by STORYBOARD.md and is not a
// tunable -- the rigid grid is what makes the piece feel cut rather than
// meandering, and it makes the video export exactly 1440 frames.
export const FPS = 60;
export const SHOT_COUNT = 6;
export const SHOT_SECONDS = 4;
export const TOTAL_SECONDS = SHOT_COUNT * SHOT_SECONDS; // 24
export const TOTAL_FRAMES = TOTAL_SECONDS * FPS; // 1440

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
