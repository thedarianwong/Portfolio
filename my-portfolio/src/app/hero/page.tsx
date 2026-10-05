'use client';

import { useCallback, useEffect, useState } from 'react';
import HeroBackdrop, { type HeroMeter } from '@/components/hero/HeroBackdrop';
import HeroTopbar from '@/components/hero/HeroTopbar';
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
import { ACTS } from '@/lib/hero/acts';
import { THEME_KEY, resolveTheme, type AdTheme } from '@/lib/hero/theme';

export default function HeroPage() {
  const [theme, setTheme] = useState<AdTheme>('dark');
  const [meter, setMeter] = useState<HeroMeter | null>(null);
  const [act, setAct] = useState(0);

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(THEME_KEY);
    } catch {
      stored = null;
    }
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    // A terminal defaults to dark; the toggle is there for people who want paper.
    setTheme(resolveTheme(stored, prefersDark || stored === null));
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    // Nothing on this page scrolls visually, so hide the scrollbar -- the
    // spacer still collects wheel and touch input.
    document.documentElement.classList.add('hero-fixed');
    return () => {
      document.documentElement.removeAttribute('data-theme');
      document.documentElement.classList.remove('hero-fixed');
    };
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
  const onAct = useCallback((i: number) => setAct(i), []);

  return (
    <div className="bg-[var(--t-bg)]">
      <HeroBackdrop theme={theme} actIndex={act} onMeter={onMeter} />

      <div className="fixed inset-x-0 top-0 z-40 bg-[var(--t-bg)]/90 backdrop-blur-sm">
        <HeroTopbar
          theme={theme}
          fps={meter?.fps ?? null}
          beatTitle={ACTS[act]?.title ?? ACTS[0].title}
          particles={meter?.particles ?? 0}
          onThemeChange={changeTheme}
        />
        <TickerTape />
      </div>

      <Stage onAct={onAct}>
        <HeroAct />
        <ProfileAct />
        <LeadershipAct />
        <SkillsAct />
        <ProjectsAct />
        <ExperienceAct />
        <ContactAct />
      </Stage>
    </div>
  );
}
