import type { StatRow as StatRowData } from '@/data/story';
import StatPanel from './StatPanel';

// Two stat cards sharing a row -- used for Frontend/Backend so they read
// as two halves of the same build instead of two separate beats. Renders
// statically, matching StatPanel (no scroll-reveal on text/data beats).
export default function StatPanelRow({ row }: { row: StatRowData }) {
  return (
    <div className="flex w-full flex-col gap-4 py-2 sm:flex-row sm:items-start">
      {row.items.map((item) => (
        <div key={item.skillCategory} className="w-full sm:flex-1">
          <StatPanel categoryName={item.skillCategory} caption={item.caption} />
        </div>
      ))}
    </div>
  );
}
