// Room palettes, copied from ADR-002 "Room palettes". Scene and UI import this read-only.
// fogDensity values are starting guesses; scene-dev tunes them later through a content-dev PR.
import type { Palettes } from '../types';

const COURT = {
  field: '#1E63C7',
  accent: '#5B93E6',
  keyLight: '#EAF0FF',
  rimLight: '#1E63C7',
  fogDensity: 0.02,
} as const;

export const PALETTES = {
  court: COURT,
  personal: { ...COURT },
  education: {
    field: '#F3E7C9',
    accent: '#E3C06A',
    keyLight: '#FFD58A',
    rimLight: null,
    fogDensity: 0.01,
  },
  projects: {
    field: '#8E1B2C',
    accent: '#C9A14A',
    keyLight: '#FFC27A',
    rimLight: '#8E1B2C',
    fogDensity: 0.015,
  },
  work: {
    field: '#4B2E83',
    accent: '#A78BFA',
    keyLight: '#FFB870',
    rimLight: '#4B2E83',
    fogDensity: 0.02,
  },
  research: {
    field: '#E0569B',
    accent: '#E0569B',
    keyLight: '#DCE6FF',
    rimLight: '#E0569B',
    fogDensity: 0.06,
  },
  press: {
    field: '#C9D1DC',
    accent: '#C9D1DC',
    keyLight: '#F4F6FA',
    rimLight: null,
    fogDensity: 0.005,
  },
} satisfies Palettes;
