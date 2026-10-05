'use client';

import { useCallback, useEffect, useState } from 'react';
import HeroStage, { type HeroMeter } from '@/components/hero/HeroStage';
import HeroTopbar from '@/components/hero/HeroTopbar';
import { BEATS } from '@/lib/hero/beats';
import { THEME_KEY, resolveTheme, type AdTheme } from '@/lib/hero/theme';

export default function HeroPage() {
  const [theme, setTheme] = useState<AdTheme>('light');
  const [meter, setMeter] = useState<HeroMeter | null>(null);

  // Resolved after mount so SSR output stays stable and there is no
  // hydration mismatch on the theme attribute.
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(THEME_KEY);
    } catch {
      stored = null;
    }
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    setTheme(resolveTheme(stored, prefersDark));
  }, []);

  // The field colour is painted by HeroStage, but data-theme has to live on
  // <html> so the --ad-* custom properties cascade to every layer.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    return () => document.documentElement.removeAttribute('data-theme');
  }, [theme]);

  const changeTheme = (next: AdTheme) => {
    setTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* private browsing -- in-memory only */
    }
  };

  const onMeter = useCallback((m: HeroMeter) => setMeter(m), []);

  return (
    <>
      <HeroTopbar
        theme={theme}
        fps={meter?.fps ?? null}
        beatTitle={meter?.shotTitle ?? BEATS[0].title}
        particles={meter?.particles ?? 0}
        onThemeChange={changeTheme}
      />
      <main id="hero-scroll">
        <HeroStage theme={theme} onMeter={onMeter} />
      </main>
    </>
  );
}
