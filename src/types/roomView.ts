// What main.ts and the HTML layer say to each other about a standing room (M5): labels on its exhibits
// and turning the head. ui-dev implements it in src/ui; nothing here names a room.
import type { RoomId } from './exhibit';
import type { ScreenRect } from './scene';

export interface RoomLabelSpot {
  /** Exhibit id. */
  id: string;
  /** Where it is on screen; null when it is out of view. */
  rect: ScreenRect | null;
}

export interface RoomTurnView {
  /** Left to right, as SceneApi.roomStops: exhibit ids (on the court: room ids), null for the middle or the hoop. */
  stops: ReadonlyArray<string | null>;
  /** The stop faced, or being turned to. */
  current: number;
  /** True from the start of a turn until it settles. */
  turning: boolean;
  /** The last stop leads to the first (the court, M5-C): neither look button is ever disabled. */
  wraps?: boolean;
}

/** Added to what mountUi takes. */
export interface RoomViewDeps {
  /** Rooms with a real walk-in. */
  walkRooms: readonly RoomId[];
  /** The visitor asks to turn: one stop left or right, or (Tab) to an exhibit's or, on the court, a room's own stop. */
  onTurn(goal: { by: -1 | 1 } | { id: string }): void;
}

/** Added to what mountUi returns. */
export interface RoomViewUi {
  /** Labels for the exhibits of the room the visitor stands in, left to right; null removes them. */
  placeRoomLabels(spots: readonly RoomLabelSpot[] | null): void;
  /** The turning controls; null when one view shows everything, or on leaving. */
  setRoomTurn(view: RoomTurnView | null): void;
}

/** Added to what mountUi returns for the court (M5-C). */
export interface CourtViewUi {
  /**
   * Where the visitor looks, for the mini map: degrees clockwise from the front hoop, mid-turn included.
   * Null hides the map (not on the court, in a walk-in, simple mode).
   */
  setHeading(degrees: number | null): void;
}
