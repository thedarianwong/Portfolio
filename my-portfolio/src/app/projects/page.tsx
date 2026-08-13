'use client';

import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import AudioToggle from '@/components/animations/AudioToggle';
import PageNavigator from '@/components/navigations/PageNavigator';
import StatusBar from '@/components/navigations/StatusBar';
import TickerTape from '@/components/layout/TickerTape';
import ProjectList from '@/components/projects/ProjectList';
import ProjectMedia from '@/components/projects/ProjectMedia';
import ProjectDetailPanel from '@/components/projects/ProjectDetailPanel';
import { getAllProjects, getCategories, categoryColor } from '@/lib/projectsData';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export default function ProjectsPage() {
  const reduceMotion = useReducedMotion();
  const all = useMemo(() => getAllProjects(), []);
  const categories = useMemo(() => getCategories(), []);

  const [activeCategory, setActiveCategory] = useState('All');
  const filtered = useMemo(
    () => (activeCategory === 'All' ? all : all.filter((p) => p.category === activeCategory)),
    [all, activeCategory]
  );

  const [selectedId, setSelectedId] = useState(all.find((p) => p.featured)?.id ?? all[0].id);
  const selected = all.find((p) => p.id === selectedId) ?? all[0];
  const color = categoryColor(selected.category, categories);

  function handleCategoryChange(cat: string) {
    setActiveCategory(cat);
    const next = cat === 'All' ? all : all.filter((p) => p.category === cat);
    if (next.length && !next.some((p) => p.id === selectedId)) {
      setSelectedId(next[0].id);
    }
  }

  return (
    <div
      className="h-dvh flex flex-col overflow-hidden text-white"
      style={{ background: 'var(--ll-bg-0)', color: 'var(--ll-fg-0)' }}
    >
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute inset-0 ll-atmosphere-bull" />
        <div className="absolute inset-0 ll-atmosphere-amber" />
      </div>

      <StatusBar />
      <TickerTape />

      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto px-4 md:px-10 pb-40 pt-8">
        <div className="max-w-6xl mx-auto w-full flex flex-col gap-6">
          <motion.div
            initial={{ opacity: 0, y: reduceMotion ? 0 : 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
          >
            <h1
              className="font-ledgerDisplay font-semibold leading-none"
              style={{ color: 'var(--ll-fg-0)', fontSize: 'clamp(2rem, 5vw, 3.25rem)' }}
            >
              Holdings
            </h1>
            <p className="mt-3 font-mono text-xs md:text-sm tracking-[0.1em] uppercase" style={{ color: 'var(--ll-fg-3)' }}>
              {all.length} positions across {categories.length} sectors
            </p>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4 items-start">
            <div className="lg:h-[70vh] lg:min-h-[480px]">
              <ProjectList
                projects={filtered}
                categories={categories}
                activeCategory={activeCategory}
                onCategoryChange={handleCategoryChange}
                selectedId={selected.id}
                onSelect={setSelectedId}
                categoryColorFn={(cat) => categoryColor(cat, categories)}
              />
            </div>

            <div className="flex flex-col gap-4">
              <ProjectMedia project={selected} color={color} />
              <ProjectDetailPanel project={selected} color={color} />
            </div>
          </div>
        </div>
      </main>

      <PageNavigator />
      <AudioToggle />
    </div>
  );
}
