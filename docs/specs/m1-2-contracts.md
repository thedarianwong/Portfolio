# M1-2: Contracts

**Owner:** lead   **Branch:** feature/m1-2-contracts (cut from feat/portfolio, PR into feat/portfolio)   **Status:** draft

## Goal
Define the shared, type-only contracts in src/types/ and the dev/preview-only `window.__hall` hook,
so the M2 lanes can build in parallel without touching each other's code.
PRD: Content model (Exhibit fields), State machine, Rendering, Testing. BUILD_PLAN: M1-2.

## Covers
- FRs: types for FR-6/7 (places), FR-10/11 (timelines, skip to `end`), FR-22 (quality tier),
  FR-23 (seek by label), FR-25 (event names). No behaviour yet.
- Budgets: none. src/types/ is type-only and adds 0 bytes to dist.

## Files (all lead-owned)
- `src/types/exhibit.ts`, `state.ts`, `events.ts`, `scene.ts`, `paths.ts`, `debug.ts`, `palette.ts`,
  `env.d.ts`, `index.ts` (re-exports).
- `palette.ts` (ADR-002, accepted) holds the type only. The values go in `src/data/palettes.ts`,
  owned by content-dev in M1-3. Scene and UI read them; they don't edit them.
- `src/main.ts`: install `window.__hall` only when `import.meta.env.DEV` or
  `import.meta.env.VITE_HALL_DEBUG === '1'`. Stub implementation: `state()` returns
  `{ name: 'frontDoor' }`, `labels()` returns `[]`, `seek()` resolves immediately. M2 wires the real versions.
- `playwright.config.ts`: the webServer build sets `VITE_HALL_DEBUG=1`, so test-runner can seek. The
  flag comes from a script or a Vite mode, never from a secrets file.

## Contract changes (proposed TypeScript)
```ts
// exhibit.ts
export type RoomId = 'projects' | 'work' | 'research' | 'education' | 'personal' | 'press';
export type Category = 'real-consumers' | 'data' | 'software';
export type Wall = 'work' | 'captain';
export type Status = 'Concept' | 'Brainstorm' | 'Scoped' | 'Planning' | 'Study' | 'Shipped'
  | 'Live' | 'Current' | 'Past' | 'Graduated' | 'Transferred';
export interface Exhibit {
  id: string; room: RoomId; category?: Category; wall?: Wall; captain?: boolean;
  year: string; title: string; status?: Status; role?: string; org?: string; oneLine: string;
  links: { repo?: string; demo?: string; writeup?: string }; seeAlso: string[]; highlights: string[];
}
// state.ts
export type Mode = 'motion' | 'simple';
export type QualityTier = 'high' | 'medium' | 'low';
export type PickTarget = { kind: 'room'; room: RoomId } | { kind: 'jersey' | 'spot'; id: string };
export type HallState = { name: 'frontDoor' } | { name: 'reveal' } | { name: 'court' }
  | { name: 'walkIn'; room: RoomId } | { name: 'room'; room: RoomId; category?: Category }
  | { name: 'exhibit'; room: RoomId; id: string };
export type HallEvent = { type: 'SHOT_MADE' } | { type: 'SKIP' } | { type: 'TIMELINE_END' }
  | { type: 'PICK'; target: PickTarget } | { type: 'OPEN'; id: string } | { type: 'CLOSE' }
  | { type: 'BACK' } | { type: 'NAVIGATE'; path: string };
// events.ts
export interface HallEvents {
  'shot:made': { tries: number }; 'room:entered': { room: RoomId; viaWalkIn: boolean };
  'exhibit:opened': { id: string }; 'scene:picked': { target: PickTarget };
  'mode:changed': { mode: Mode }; 'quality:changed': { tier: QualityTier };
}
export interface EventBus {
  on<K extends keyof HallEvents>(name: K, fn: (p: HallEvents[K]) => void): () => void;
  emit<K extends keyof HallEvents>(name: K, payload: HallEvents[K]): void;
}
// scene.ts (three-free on purpose, so it holds for either renderer in ADR-001)
export interface Vec3 { x: number; y: number; z: number }
export interface CameraPose { position: Vec3; target: Vec3; fov: number }
export interface SceneApi {
  init(canvas: HTMLCanvasElement, tier: QualityTier): Promise<void>;
  attachRoom(room: RoomId | 'court'): Promise<void>; // loads on first approach, then cached
  setQuality(tier: QualityTier): void;
  setCameraPose(pose: CameraPose): void;
  pick(clientX: number, clientY: number): PickTarget | null;
  dispose(): void;
}
// paths.ts
export type PathId = 'frontdoor' | 'reveal' | RoomId;
export interface PathApi {
  play(id: PathId): Promise<void>;   // resolves on label 'end'
  seek(id: PathId, label: string): void;
  skipToEnd(): void;                 // any input
  endPose(id: PathId): CameraPose;   // deep links and repeat visits
  labels(id: PathId): string[];      // last item is always 'end'
}
// debug.ts
export interface HallDebug {
  seek(label: string, path?: PathId): Promise<void>; // resolves after that frame has rendered
  state(): HallState; mode(): Mode; labels(path?: PathId): string[];
}
declare global { interface Window { __hall?: HallDebug } }
// palette.ts (ADR-002). Type only; values live in src/data/palettes.ts (M1-3)
export type HexColor = `#${string}`;
export interface RoomPalette {
  field: HexColor; accent: HexColor; keyLight: HexColor; rimLight: HexColor | null;
  fogDensity: number; // fog colour is always #000000, so only density varies
}
export type Palettes = Record<RoomId | 'court', RoomPalette>; // 'personal' repeats the court values
```
`status` is optional because the PRD's rookie jersey row reads "n/a". No status means no chip.

## Acceptance checks
- [ ] typecheck, lint, test and build pass.
- [ ] src/types/ has no runtime code (only `type`, `interface` and `declare`). A grep of dist finds no code from it.
- [ ] `npm run dev`: `window.__hall` is defined. Default `npm run build`: `__hall` is absent from dist JS.
      `VITE_HALL_DEBUG=1 npm run build`: present.
- [ ] Exhibit fields match the PRD Exhibit fields table one to one. Status matches the Status list exactly.
- [ ] No contract imports `three`, `gsap` or anything under src/ outside src/types/.
- [ ] `palette.ts` is type only: it contains no palette values or hex literals other than the `#` in `HexColor`.
- [ ] `Palettes` is a `Record` over every `RoomId` plus `'court'`, so an object missing any key fails
      typecheck. A type test that leaves out one key gets a `@ts-expect-error`.
- [ ] Every colour field is `HexColor`, so a plain string such as `'red'` fails typecheck. M1-3 adds
      the runtime check that each value is a 6-digit hex.
- [ ] Visual: none.

## Out of scope
- Implementations: bus, machine, router (ui-dev), SceneApi (scene-dev), PathApi (camera-dev), schema (M1-3).
- Runtime lists such as `STATUSES`. They live in src/data/schema.ts (M1-3).

## Dependencies
- M1-1 merged.

## Open questions for Darian
- Debug hook scope: should `__hall` be included in dev and in local preview builds and left out of
  the production build? Local preview builds get `VITE_HALL_DEBUG=1` from a script or a Vite mode
  (for example `vite build --mode preview`), never from a secrets file.
- Rookie jersey: confirm no status chip (status left empty) rather than adding a new status.
