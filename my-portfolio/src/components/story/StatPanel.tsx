'use client';

import { getSkillCategory } from '@/lib/storySource';

const PROFICIENCY_WIDTH: Record<string, string> = {
  beginner: '33%',
  intermediate: '66%',
  advanced: '100%',
};

export default function StatPanel({
  categoryName,
  caption,
}: {
  categoryName: string;
  caption: string;
}) {
  const category = getSkillCategory(categoryName);

  return (
    <div className="flex min-h-screen w-full flex-col justify-center gap-6 bg-[#141414] p-8 text-white">
      <div>
        <p className="text-xs uppercase tracking-wide text-white/50">Training Arc</p>
        <h3 className="text-2xl font-semibold">{categoryName}</h3>
        <p className="mt-1 text-sm text-white/60">{caption}</p>
      </div>
      <div className="flex flex-col gap-3">
        {(category?.items ?? []).map((item) => (
          <div key={item.name}>
            <div className="flex justify-between text-sm">
              <span>{item.name}</span>
              <span className="text-white/50">{item.years} yr{item.years === 1 ? '' : 's'}</span>
            </div>
            <div className="mt-1 h-2 w-full rounded-full bg-white/10">
              <div
                className="h-2 rounded-full bg-white/70"
                style={{ width: PROFICIENCY_WIDTH[item.proficiency] ?? '33%' }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
