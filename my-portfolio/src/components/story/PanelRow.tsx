import type { PanelRow as PanelRowData } from '@/data/story';
import Panel from './Panel';

// Two panels sharing a row -- a director's call made per-scene in
// story.ts, not inferred automatically. Fills the same reading column
// Chapter.tsx sets for everything else.
export default function PanelRow({ row }: { row: PanelRowData }) {
  return (
    <div className="flex w-full flex-col gap-2 sm:flex-row">
      {row.panels.map((panel) => (
        <div key={panel.id} className="w-full sm:flex-1">
          <Panel panel={panel} />
        </div>
      ))}
    </div>
  );
}
