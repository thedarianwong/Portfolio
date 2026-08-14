'use client';

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

type StoryUIValue = {
  activeRef: string | null;
  openDrawer: (ref: string) => void;
  closeDrawer: () => void;
};

const StoryUIContext = createContext<StoryUIValue | null>(null);

export function StoryUIProvider({ children }: { children: ReactNode }) {
  const [activeRef, setActiveRef] = useState<string | null>(null);

  const value = useMemo<StoryUIValue>(
    () => ({
      activeRef,
      openDrawer: (ref: string) => setActiveRef(ref),
      closeDrawer: () => setActiveRef(null),
    }),
    [activeRef]
  );

  return <StoryUIContext.Provider value={value}>{children}</StoryUIContext.Provider>;
}

export function useStoryUI(): StoryUIValue {
  const ctx = useContext(StoryUIContext);
  if (!ctx) throw new Error('useStoryUI must be used within StoryUIProvider');
  return ctx;
}
