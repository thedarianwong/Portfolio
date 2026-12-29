import type { Exhibit, RoomId } from './exhibit';
import type { EventBus } from './events';
import type { Palettes } from './palette';
import type { PickTarget, QualityTier } from './state';

// Three-free on purpose, so the contract holds for either renderer (ADR-001).

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface CameraPose {
  position: Vec3;
  target: Vec3;
  fov: number;
}

/** Every place the visitor can stand: the six rooms plus the court. */
export type PlaceId = RoomId | 'court';

export interface SceneDeps {
  /** Emits 'scene:picked' and 'quality:changed'. */
  bus: Pick<EventBus, 'emit'>;
  /** Which jerseys, lockers and tapes to build. */
  exhibits: readonly Exhibit[];
  /** Lights and fog per place. */
  palettes: Palettes;
  /** Painted over the tunnels (M5-C): the page's own room names. */
  roomNames?: Readonly<Record<RoomId, string>>;
  /** In lights on the jumbotron (M5-C). */
  hallOf?: string;
}

export type CreateScene = (deps: SceneDeps) => SceneApi;

export type RevealLight =
  | 'house:1' | 'house:2' | 'house:3' | 'house:4'
  | 'jumbotron' | 'rafters'
  | 'sign:projects' | 'sign:work' | 'sign:research' | 'sign:press'
  /** 0 empty stands .. 1 full house (ADR-003); 1 after init like every level. */
  | 'crowd';

/** Walk-in lights (M4), kept apart from RevealLight so the reveal does not change. All are 1 after init. */
export type WalkLight =
  /** Corridor strips and glow. The far-end glow shows only above 0.95; 1 is the standing court look. */
  | 'tunnel'
  /** Lights of the attached room; a room ignores the ones it does not use. All at 0 renders fully black. */
  | 'room:fill' | 'room:key' | 'room:rise' | 'room:drape'
  | 'room:spot:1' | 'room:spot:2' | 'room:spot:3';

/**
 * Props that move in a walk-in (M5): 0 before, 1 finished. All are 1 after init, so deep links show the
 * finished room. Not lights: black and the way back never touch them.
 */
export type RoomMove = 'room:move:1' | 'room:move:2' | 'room:move:3';

/**
 * The Retirement (M5-B1): the three rafters jerseys, the spotlight on the newest, and how high it hangs
 * (0 on its bar on the floor, 1 in the rafters). At rest all are 1 except 'retire:spot', which is 0: the
 * standing court. The reveal and the other walk-ins never touch them.
 */
export type RetireLevel = 'retire:left' | 'retire:right' | 'retire:middle' | 'retire:spot' | 'retire:rise';

/**
 * Shoot Around (M5-B2). At rest, on the standing court, all are 0. key: the one light on the visitor and the hoop.
 * play: the ball from the floor into the hands, both dribbles and the step back, 1 at the release. flight: 0 at the
 * release, 0.8 in the rim, 1 at rest under the hoop (src/paths/roomSets.ts); the interests' signs light as the ball passes them.
 */
export type ShootLevel = 'shoot:key' | 'shoot:play' | 'shoot:flight';

/**
 * One direction the standing visitor can face (M5). `id` is the exhibit faced, or on the court (M5-C) the room
 * whose tunnel is faced; null is the middle, or on the court the hoop: the place's end frame.
 */
export interface RoomStop {
  id: string | null;
  pose: CameraPose;
}

/** Reveal (M3) and walk-in (M4) lighting. SceneApi extends it since the M3 wire step 2. */
export interface SceneLighting {
  /** 0 dark .. 1 lit; every light is 1 after init, so deep links stay lit. */
  setLightLevel(light: RevealLight | WalkLight | RoomMove | RetireLevel | ShootLevel, level: number): void;
}

/** CSS pixels, relative to the viewport. */
export interface ScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SceneApi extends SceneLighting {
  init(canvas: HTMLCanvasElement, tier: QualityTier): Promise<void>;
  /** Loads on first approach, then stays cached (FR-24). */
  attachRoom(room: PlaceId): Promise<void>;
  /** Loads the room's code and builds it hidden (M4). Nothing on screen changes; safe to call again. */
  prepareRoom(room: PlaceId): Promise<void>;
  /**
   * Swaps the visible place and compiles it if it is new (M4). Nothing draws until it resolves, so call
   * it only on a black or covered frame.
   */
  showPlace(place: PlaceId): Promise<void>;
  setQuality(tier: QualityTier): void;
  setCameraPose(pose: CameraPose): void;
  /** Standing visitor pose for a place. M2 end frames; PathApi.endPose takes over from M4. */
  endFrame(place: PlaceId): CameraPose;
  pick(clientX: number, clientY: number): PickTarget | null;
  /** Where a pickable of the visible place is on screen, or null. HTML labels sit there (M4). */
  screenRect(target: PickTarget): ScreenRect | null;
  /**
   * Where the visitor can turn, left to right, for the current screen shape (M5). Empty when one view
   * shows everything. The court has the same five on every screen, and its last leads to its first (M5-C).
   */
  roomStops(room: PlaceId): readonly RoomStop[];
  /**
   * The court stop faced, or being turned to (M5-C): a room id, or null for the hoop. The jumbotron's ring
   * screen names it. Optional only until the models are in.
   */
  setFaced?(id: string | null): void;
  /** Render one frame now; resolves after it is on screen (used by window.__hall.seek). */
  renderNow(): Promise<void>;
  /**
   * Compile the attached place's shaders and pipelines so the first frame after the front door never
   * stalls. The high tier also draws the place in parts, so call it only while the canvas is covered,
   * and draw a whole frame before uncovering it. Call after init + attachRoom; safe to call again.
   */
  warmUp(): Promise<void>;
  /** Stop or restart the render loop: simple mode, hidden tabs, open exhibits over a still frame. */
  setPaused(paused: boolean): void;
  dispose(): void;
}
