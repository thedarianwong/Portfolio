// Status chips (FR-15, ADR-002). The three groups are decided in ADR-002; colour never signals prestige.
// This is the only TypeScript file in src/ui that names a status. The chip markup comes from content.
import type { Status } from '../types';

export type ChipGroup = 'now' | 'done' | 'notYet';

export const CHIP_GROUP: Record<Status, ChipGroup> = {
  Live: 'now',
  Current: 'now',
  Shipped: 'done',
  Study: 'done',
  Past: 'done',
  Graduated: 'done',
  Transferred: 'done',
  Concept: 'notYet',
  Brainstorm: 'notYet',
  Scoped: 'notYet',
  Planning: 'notYet',
};

export function isStatus(value: string | undefined): value is Status {
  return value !== undefined && Object.prototype.hasOwnProperty.call(CHIP_GROUP, value);
}

/** Stamps each chip with its group. A chip whose status is not on the list is removed, never shown. */
export function enhanceChips(root: ParentNode): void {
  for (const chip of root.querySelectorAll<HTMLElement>('.chip')) {
    const status = chip.dataset['status'];
    if (!isStatus(status)) {
      chip.remove();
      continue;
    }
    chip.dataset['group'] = CHIP_GROUP[status];
  }
}
