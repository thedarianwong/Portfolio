'use client';

import profileData from '@/data/profile.json';

export default function Cover() {
  return (
    <section className="relative flex min-h-screen w-full flex-col items-center justify-center px-6 text-center">
      <div className="pointer-events-none absolute inset-x-6 top-6 flex items-center justify-between text-xs uppercase tracking-[0.2em] text-white/40 sm:inset-x-10 sm:top-10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/darian-logo.svg" alt="Darian" className="h-5 w-auto sm:h-6" />
        <span>Vol.01 · Issue 001</span>
      </div>
      <p className="text-xs uppercase tracking-[0.3em] text-white/40">Prologue</p>
      <h1 className="mt-4 text-4xl font-bold uppercase leading-tight text-white sm:text-6xl">
        the<span className="text-[var(--acc-vio)]">darianwong</span>
      </h1>
      <p className="mt-6 max-w-md text-sm leading-relaxed text-white/60 sm:text-base">
        {profileData.tagline} — told one panel at a time.
      </p>
      <div className="mt-16 flex flex-col items-center gap-2 text-white/30">
        <span className="text-xs uppercase tracking-[0.2em]">Scroll to begin</span>
        <span className="animate-bounce text-lg">↓</span>
      </div>
    </section>
  );
}
