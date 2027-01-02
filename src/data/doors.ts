// The four tunnels wear their room button's colours (Darian 2027-01-01): the plate over the opening is the button's own colour, the
// rim round it the button's bright line, and the light in the tunnel the same colour lit up. Buttons: src/ui/buttons.css (tested).
import type { RoomId } from '../types';

export type DoorRoom = Extract<RoomId, 'projects' | 'work' | 'research' | 'press'>;

export const DOORS: Readonly<Record<DoorRoom, { plate: string; rim: string; light: string }>> = {
  projects: { plate: '#7a4632', rim: '#f2c878', light: '#edaa4a' },
  work: { plate: '#94593a', rim: '#ffe4c2', light: '#dd8a58' },
  research: { plate: '#2b3e66', rim: '#b4d2ea', light: '#4a7fd6' },
  press: { plate: '#4f4c8a', rim: '#dcd8ff', light: '#8d82ee' },
};
