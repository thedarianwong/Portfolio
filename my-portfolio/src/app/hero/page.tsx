'use client';

import { useCallback, useEffect, useState } from 'react';
import HeroStage, { type HeroMeter } from '@/components/hero/HeroStage';
import HeroTopbar, { HERO_MODE_KEY, type HeroMode } from '@/components/hero/HeroTopbar';
import { SHOTS } from '@/lib/hero/shots';

export default function HeroPage() {
  const [mode, setMode] = useState<HeroMode>('story');
  const [meter, setMeter] = useState<HeroMeter | null>(null);

  // Resolve the stored/preferred mode after mount so SSR output stays stable.
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(HERO_MODE_KEY);
    } catch {
      stored = null;
    }
    if (stored === 'story' || stored === 'catalog') {
      setMode(stored);
      return;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setMode('catalog');
    }
  }, []);

  const changeMode = (next: HeroMode) => {
    setMode(next);
    try {
      localStorage.setItem(HERO_MODE_KEY, next);
    } catch {
      /* private browsing -- in-memory only */
    }
    window.scrollTo(0, 0);
  };

  const onMeter = useCallback((m: HeroMeter) => setMeter(m), []);

  return (
    <>
      <HeroTopbar
        mode={mode}
        fps={meter?.fps ?? null}
        shotTitle={meter?.shotTitle ?? SHOTS[0].title}
        particles={meter?.particles ?? 0}
        onModeChange={changeMode}
      />

      {mode === 'story' ? (
        <main id="hero-scroll">
          <HeroStage onMeter={onMeter} />
        </main>
      ) : (
        <main className="relative px-4 pb-40 pt-24">
          <p className="mx-auto max-w-3xl font-[family-name:var(--font-mono)] text-sm text-white/40">
            catalog mounts here
          </p>
        </main>
      )}
    </>
  );
}
