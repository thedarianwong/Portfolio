'use client';

import { useEffect, useState } from 'react';
import HeroTopbar, { HERO_MODE_KEY, type HeroMode } from '@/components/hero/HeroTopbar';
import { SCROLL_VH } from '@/lib/hero/constants';
import { SHOTS } from '@/lib/hero/shots';

export default function HeroPage() {
  const [mode, setMode] = useState<HeroMode>('story');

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

  return (
    <>
      <HeroTopbar
        mode={mode}
        fps={null}
        shotTitle={SHOTS[0].title}
        particles={0}
        onModeChange={changeMode}
      />

      {mode === 'story' ? (
        <main id="hero-scroll" className="relative" style={{ height: `${SCROLL_VH}vh` }}>
          <div className="sticky top-0 flex h-screen items-center justify-center">
            <p className="font-[family-name:var(--font-mono)] text-sm text-white/40">
              stage mounts here
            </p>
          </div>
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
