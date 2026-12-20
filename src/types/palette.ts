import type { RoomId } from './exhibit';

// ADR-002. Type only: the values live in src/data/palettes.ts (content-dev, M1-3).

export type HexColor = `#${string}`;

export interface RoomPalette {
  /** The room's colour (carpet, felt, steel...), also the jersey-twill outline. */
  field: HexColor;
  /** Text-safe accent on black. */
  accent: HexColor;
  keyLight: HexColor;
  rimLight: HexColor | null;
  /** Fog colour is always #000000, so only density varies. */
  fogDensity: number;
}

/** Every RoomId plus the court; 'personal' repeats the court values. */
export type Palettes = Record<RoomId | 'court', RoomPalette>;
