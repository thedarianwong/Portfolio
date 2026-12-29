// Where SFU 26 starts in The Retirement (docs/specs/m5-b1-the-retirement.md, notes on the rough version). The only
// copy: the camera (education.ts) and the scene (src/scene/retireLayout.ts) both read it. It is a file of its own
// so the main 3D chunk can import it without the rest of tuning.ts. Metres.
export const JERSEY_LIFT = {
  /** Height of the bar, the jersey's top edge, before the lift: the hem is `height` lower, 0.8 m up. */
  barFrom: 3.8,
  /** The jersey, bar to hem. */
  height: 3,
} as const;
