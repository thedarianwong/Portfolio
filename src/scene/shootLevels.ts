// Shoot Around's three levels (src/types/scene.ts ShootLevel). Pure: no three.js import.
import type { ShootLevel } from '../types';

export const SHOOT_LEVELS: readonly ShootLevel[] = ['shoot:key', 'shoot:play', 'shoot:flight'];
export const isShootLevel = (l: string): l is ShootLevel => (SHOOT_LEVELS as readonly string[]).includes(l);

/** What Shoot Around's level draws at while the dress-up's dark (`shade`) is on: only the key light dims. Play and flight are
 *  positions in a shot's time, so a dark court must not move them (a direct link would replay the whole shot when the light returns). */
export const shootDrawn = (l: ShootLevel, value: number, shade: number): number => (l === 'shoot:key' ? value * shade : value);

/** How much of the arc and the ball shows. While the shot plays: all. Once it is over they are lit by the key light, so a room held
 *  black (a direct link while the models load) is black. */
export const restLight = (flight: number, key: number): number => (flight >= 1 ? Math.min(1, Math.max(0, key / 0.2)) : 1);
