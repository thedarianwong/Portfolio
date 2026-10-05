import { getSkillCategory } from '@/lib/storySource';
import { skillIcons } from '@/lib/skillIcons';
import { Badge } from './DataCard';

const PROFICIENCY_WIDTH: Record<string, string> = {
  beginner: '33%',
  intermediate: '66%',
  advanced: '100%',
};

// Renders statically -- no scroll-reveal motion, that's reserved for
// panel art (see gsapScroll.ts).
export default function StatPanel({
  categoryName,
  caption,
}: {
  categoryName: string;
  caption: string;
}) {
  const category = getSkillCategory(categoryName);

  return (
    <div className="flex w-full justify-center py-2">
      <div className="w-full max-w-md rounded-sm border border-[var(--acc-vio)]/30 bg-white/[0.03] p-6 text-left shadow-[0_0_30px_rgba(196,77,255,0.08)] sm:max-w-lg">
        <Badge>Training Arc</Badge>
        <h3 className="mt-2 text-xl font-semibold text-white">{categoryName}</h3>
        <p className="mt-1 text-sm text-white/60">{caption}</p>
        <div className="mt-5 flex flex-col gap-3">
          {(category?.items ?? []).map((item) => {
            const config = skillIcons[item.icon];
            const Icon = config?.icon;
            return (
              <div key={item.name}>
                <div className="flex items-center justify-between text-sm text-white/90">
                  <span className="flex items-center gap-2">
                    {Icon && <Icon className="h-4 w-4 shrink-0" style={{ color: config.color }} />}
                    {item.name}
                  </span>
                  <span className="text-white/40">
                    {item.years} yr{item.years === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-white/10">
                  <div
                    className="h-1.5 rounded-full bg-[var(--acc-vio)]"
                    style={{ width: PROFICIENCY_WIDTH[item.proficiency] ?? '33%' }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
