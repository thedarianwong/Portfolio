'use client';

import { useCallback, useEffect, useState } from 'react';
import HeroTopbar from '@/components/hero/HeroTopbar';
import IslandNav from '@/components/hero/terminal/IslandNav';
import Stage from '@/components/hero/terminal/Stage';
import TickerTape from '@/components/hero/terminal/TickerTape';
import {
  ContactAct,
  ExperienceAct,
  HeroAct,
  LeadershipAct,
  ProfileAct,
  ProjectsAct,
  SkillsAct,
} from '@/components/hero/terminal/Acts';
import { ACT_COUNT } from '@/lib/hero/acts';
import { THEME_KEY, resolveTheme, type AdTheme } from '@/lib/hero/theme';

/**
 * The page is deliberately thin now. There is no particle canvas and no 3D
 * object: both were background motion competing with the words, and the words
 * are the product. What is left is type, hairlines, and the ticker.
 */
export default function HeroPage() {
  const [theme, setTheme] = useState<AdTheme>('light');
  const [act, setAct] = useState(0);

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

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    // Nothing here scrolls visually, so hide the scrollbar -- the spacer
    // still collects wheel and touch input.
    document.documentElement.classList.add('hero-fixed');
    return () => {
      document.documentElement.removeAttribute('data-theme');
      document.documentElement.classList.remove('hero-fixed');
    };
  }, [theme]);

  const changeTheme = useCallback((next: AdTheme) => {
    setTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* private browsing -- in-memory only */
    }
  }, []);

  // React state only when the rounded act actually changes. Re-rendering on
  // every scroll frame would undo the whole point of the fixed stage.
  const onProgress = useCallback((p: number) => {
    const idx = Math.max(0, Math.min(ACT_COUNT - 1, Math.round(p)));
    setAct((prev) => (prev === idx ? prev : idx));
  }, []);

  return (
    <div className="min-h-screen bg-[var(--t-bg)]">
      <div className="fixed inset-x-0 top-0 z-40 border-b border-[var(--t-grid)] bg-[var(--t-bg)]/80 backdrop-blur-xl">
        <HeroTopbar theme={theme} onThemeChange={changeTheme} />
        <TickerTape />
      </div>

      <Stage onProgress={onProgress}>
        <HeroAct />
        <ProfileAct />
        <LeadershipAct />
        <SkillsAct />
        <ProjectsAct />
        <ExperienceAct />
        <ContactAct />
      </Stage>

      <IslandNav active={act} />
    </div>
  );
}
