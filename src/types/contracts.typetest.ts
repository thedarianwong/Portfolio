// Type-level checks, run by `npm run typecheck`. Types only: nothing here reaches the bundle.
import type { Status } from './exhibit';
import type { HexColor, Palettes } from './palette';
import type { PathApi } from './paths';
import type { HallEvents } from './events';
import type { ShotResult } from './shot';

type IsFalse<T extends false> = T;
type IsTrue<T extends true> = T;

// Palettes needs every RoomId plus 'court': a map missing one key is not a Palettes.
export type PaletteMissingPress = IsFalse<Omit<Palettes, 'press'> extends Palettes ? true : false>;
export type PaletteMissingCourt = IsFalse<Omit<Palettes, 'court'> extends Palettes ? true : false>;
// Colours are hex strings only.
export type PlainNameIsNotHex = IsFalse<'red' extends HexColor ? true : false>;
export type HexIsHex = IsTrue<'#1E63C7' extends HexColor ? true : false>;
// The status list is closed.
export type NoInventedStatus = IsFalse<'Legend' extends Status ? true : false>;
// @ts-expect-error a status outside the PRD list is rejected
export type RejectsInventedStatus = IsTrue<'Legend' extends Status ? true : false>;
// Timelines expose their labels for seeking.
export type LabelsAreStrings = IsTrue<ReturnType<PathApi['labels']> extends string[] ? true : false>;
// The shot result list is closed, and a make keeps its M2 payload.
export type NoInventedResult = IsFalse<'airball' extends ShotResult ? true : false>;
export type MadeKeepsTries = IsTrue<HallEvents['shot:made'] extends { tries: number } ? true : false>;
