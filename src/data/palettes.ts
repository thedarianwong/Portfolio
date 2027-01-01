// Room palettes, copied from ADR-002 "Room palettes". Scene and UI import this read-only.
// fogDensity values are starting guesses; scene-dev tunes them later through a content-dev PR.
import type { Palettes } from '../types';

const COURT = {
  field: '#2F86BE',
  accent: '#8CCBEA',
  keyLight: '#FFEBCB',
  rimLight: '#4FA3D6',
  fogDensity: 0.02,
} as const;

export const PALETTES = {
  court: COURT,
  personal: { ...COURT },
  education: {
    field: '#F3E3BF',
    accent: '#F5CF85',
    keyLight: '#FFE6BC',
    rimLight: '#4FA3D6',
    fogDensity: 0.02,
  },
  projects: {
    field: '#E9B85C',
    accent: '#F5CF85',
    keyLight: '#FFE6BC',
    rimLight: '#4FA3D6',
    fogDensity: 0.015,
  },
  work: {
    field: '#3F97CC',
    accent: '#8CCBEA',
    keyLight: '#FFDDAA',
    rimLight: '#4FA3D6',
    fogDensity: 0.02,
  },
  research: {
    field: '#62BBDD',
    accent: '#A5DDF0',
    keyLight: '#DDF1FA',
    rimLight: '#4FA3D6',
    fogDensity: 0.06,
  },
  press: {
    field: '#CFE8F3',
    accent: '#BFE3F2',
    keyLight: '#FFF1DA',
    rimLight: '#4FA3D6',
    fogDensity: 0.005,
  },
} satisfies Palettes;
