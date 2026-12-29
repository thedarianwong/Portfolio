// Shoot Around's three levels (src/types/scene.ts ShootLevel). Pure: no three.js import.
import type { ShootLevel } from '../types';

export const SHOOT_LEVELS: readonly ShootLevel[] = ['shoot:key', 'shoot:play', 'shoot:flight'];
export const isShootLevel = (l: string): l is ShootLevel => (SHOOT_LEVELS as readonly string[]).includes(l);
