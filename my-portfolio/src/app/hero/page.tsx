'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import HeroBackdrop, { type HeroMeter } from '@/components/hero/HeroBackdrop';
import HeroObject, {
  ObjectSwitcher,
  useObjectVariant,
} from '@/components/hero/HeroObject';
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
  // The backdrop hands back a setter; the stage calls it on every scroll
  // frame, so both read the same number on the same frame.
  const setActPos = useRef<((p: number) => void) | null>(null);
  // The 3D object reads the same number on the same frame, for the same
  // reason: two clocks is what made the transitions overlap last time.
  const setObjPos = useRef<((p: number) => void) | null>(null);
  const [variant, setVariant] = useObjectVariant();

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
  const onReady = useCallback((fn: (p: number) => void) => {
    setActPos.current = fn;
  }, []);
  const onObjectReady = useCallback((fn: (p: number) => void) => {
    setObjPos.current = fn;
  }, []);
  const onProgress = useCallback((p: number) => {
    setActPos.current?.(p);
    setObjPos.current?.(p);
    // React state only for the chrome label, and only when it changes --
    // re-rendering on every scroll frame would undo the whole point.
    const idx = Math.max(0, Math.min(ACTS.length - 1, Math.round(p)));
    setAct((prev) => (prev === idx ? prev : idx));
  }, []);

  return (
    <div className="bg-[var(--t-bg)]">
      <HeroBackdrop theme={theme} onMeter={onMeter} onReady={onReady} />
      <HeroObject theme={theme} variant={variant} onReady={onObjectReady} />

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

      <Stage onProgress={onProgress}>
        <HeroAct />
        <ProfileAct />
        <LeadershipAct />
        <SkillsAct />
        <ProjectsAct />
        <ExperienceAct />
        <ContactAct />
      </Stage>

      <ObjectSwitcher current={variant} onChange={setVariant} />
    </div>
  );
}
