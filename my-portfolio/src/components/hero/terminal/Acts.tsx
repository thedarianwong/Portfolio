'use client';

import { useState } from 'react';
import { COMPANY_LOGOS } from '@/lib/companyLogos';
import { ACTS } from '@/lib/hero/acts';
import {
  education,
  kpis,
  leadership,
  profile,
  projectCategories,
  projects,
  skillCategories,
  workHistory,
} from '@/lib/hero/content';
import { Candles, Label, Meter, accentOf } from './primitives';

/*
 * Seven acts, each sized to exactly one viewport. Nothing here scrolls -- the
 * stage swaps acts in place, so every layout has to earn its space.
 *
 * Shared shell: a code + title block top-left, content below. Keeping that
 * constant is what lets the eye stay put while everything else changes.
 */

function Shell({
  index,
  children,
  wide = false,
}: {
  index: number;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const act = ACTS[index];
  const color = accentOf(act.accent);
  return (
    <div
      className={`mx-auto flex h-full w-full flex-col justify-center gap-5 px-5 sm:px-10 ${
        wide ? 'max-w-[1500px]' : 'max-w-6xl'
      }`}
    >
      <header data-act-in>
        <div className="flex items-baseline gap-3">
          <span
            className="font-[family-name:var(--font-mono)] text-[11px] tabular-nums tracking-[0.18em]"
            style={{ color }}
          >
            {act.code}
          </span>
          <h2 className="font-[family-name:var(--font-display)] text-[clamp(22px,3.6vw,44px)] uppercase leading-[0.9] tracking-[-0.01em] text-[var(--t-fg)]">
            {act.title}
          </h2>
          <span className="hidden font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.14em] text-[var(--t-fg-dim)] sm:inline">
            {act.brief}
          </span>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <span className="h-[2px] w-10 shrink-0" style={{ background: color }} />
          <div className="h-px flex-1 bg-[var(--t-grid)]" />
        </div>
      </header>
      {children}
    </div>
  );
}

/** Panel with a reveal hook. Children stagger via [data-act-in]. */
function P({
  children,
  className = '',
  inset = false,
}: {
  children: React.ReactNode;
  className?: string;
  inset?: boolean;
}) {
  return (
    <div
      data-act-in
      className={`border border-[var(--t-grid-strong)] bg-[var(--t-panel)]/95 backdrop-blur-[3px] ${
        inset ? '' : 'p-4'
      } ${className}`}
    >
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------- 00 */

export function HeroAct() {
  const work = workHistory();
  const live = work.find((w) => w.ongoing);
  return (
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col justify-center px-5 sm:px-10">
      <div className="grid items-center gap-8">
        <div>
          <div data-act-in>
            <Label>Now trading</Label>
          </div>
          <h1
            data-act-in
            className="mt-3 font-[family-name:var(--font-display)] text-[clamp(44px,9vw,110px)] uppercase leading-[0.82] tracking-[-0.025em] text-[var(--t-fg)]"
          >
            Darian
            <br />
            Wong
          </h1>
          <p
            data-act-in
            className="mt-5 max-w-[34ch] font-[family-name:var(--font-mono)] text-[12px] uppercase leading-relaxed tracking-[0.12em] text-[var(--t-fg-dim)]"
          >
            {profile.tagline} · Vancouver, BC
          </p>
          <div data-act-in className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
            <span className="flex items-center gap-2 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.14em]">
              <span
                className="status-dot inline-block h-1.5 w-1.5 rounded-full"
                style={{ background: 'var(--t-bull)' }}
              />
              <span style={{ color: 'var(--t-bull)' }}>Available 2026</span>
            </span>
            {live && (
              <span className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.14em] text-[var(--t-fg-dim)]">
                Currently · {live.short}
              </span>
            )}
          </div>

          {/*
            The right half of this act belongs to the 3D object now, so the
            quote card's figures move inline rather than being dropped -- the
            card and the object were occupying exactly the same space and the
            object is the stronger thing to put there.
          */}
          <dl
            data-act-in
            className="mt-8 flex max-w-[30rem] divide-x divide-[var(--t-grid)] border-y border-[var(--t-grid-strong)]"
          >
            {kpis()
              .slice(0, 3)
              .map((k) => (
                <div key={k.label} className="flex-1 py-3 pl-4 first:pl-0">
                  <dt className="font-[family-name:var(--font-mono)] text-[8.5px] uppercase leading-tight tracking-[0.12em] text-[var(--t-fg-faint)]">
                    {k.label}
                  </dt>
                  <dd className="mt-1 font-[family-name:var(--font-display)] text-[22px] leading-none tabular-nums text-[var(--t-fg)]">
                    {k.value}
                  </dd>
                </div>
              ))}
          </dl>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------- 01 */

export function ProfileAct() {
  const edu = education()[0];
  return (
    <Shell index={1}>
      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <P className="flex flex-col justify-between gap-4">
          <p className="max-w-[58ch] text-[clamp(13px,1.35vw,16px)] leading-relaxed text-[var(--t-fg)]">
            {profile.bio}
          </p>
          {edu && (
            <div className="border-t border-[var(--t-grid)] pt-3">
              <Label>Education</Label>
              <p className="mt-1.5 font-[family-name:var(--font-display)] text-base uppercase leading-tight text-[var(--t-fg)]">
                {edu.degree}, {edu.field}
              </p>
              <p className="mt-1 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.12em] text-[var(--t-fg-dim)]">
                {edu.institution} · {edu.startDate} – {edu.endDate}
              </p>
            </div>
          )}
        </P>
        <div className="grid grid-cols-2 gap-3">
          {kpis().map((k, i) => (
            <P key={k.label} className="flex flex-col justify-between">
              <Label>{k.label}</Label>
              <div className="mt-1 flex items-baseline gap-1">
                <span
                  className="font-[family-name:var(--font-display)] text-[clamp(26px,3.6vw,40px)] leading-none tabular-nums"
                  style={{ color: accentOf(i % 2 === 0 ? 'bull' : 'amber') }}
                >
                  {k.value}
                </span>
                <span
                  className="font-[family-name:var(--font-mono)] text-[10px]"
                  style={{ color: accentOf(i % 2 === 0 ? 'bull' : 'amber') }}
                >
                  &#9650;
                </span>
              </div>
              <p className="mt-1 font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.1em] text-[var(--t-fg-faint)]">
                {k.note}
              </p>
            </P>
          ))}
        </div>
      </div>
    </Shell>
  );
}

/* -------------------------------------------------------------------- 02 */

export function LeadershipAct() {
  return (
    <Shell index={2}>
      <div className="grid gap-4 md:grid-cols-3">
        {leadership().map((l) => (
          <P key={l.id} className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <Label>{l.orgShort}</Label>
              <Candles seed={l.id} bars={10} up />
            </div>
            <div>
              <h3 className="font-[family-name:var(--font-display)] text-[clamp(16px,1.7vw,22px)] uppercase leading-tight text-[var(--t-fg)]">
                {l.role}
              </h3>
              <p className="mt-1 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.12em] text-[var(--t-fg-dim)]">
                {l.org}
              </p>
            </div>
            <p className="text-[13px] leading-relaxed text-[var(--t-fg-dim)]">{l.detail}</p>
            <p className="mt-auto border-t border-[var(--t-grid)] pt-2 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.12em] text-[var(--t-fg-faint)]">
              {l.dates}
            </p>
          </P>
        ))}
      </div>
    </Shell>
  );
}

/* -------------------------------------------------------------------- 03 */

export function SkillsAct() {
  return (
    <Shell index={3} wide>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {skillCategories().map((cat) => (
          <P key={cat.category} inset className="flex min-h-0 flex-col">
            <div className="flex items-baseline justify-between border-b border-[var(--t-grid-strong)] px-3 py-2">
              <h3 className="font-[family-name:var(--font-display)] text-[13px] uppercase tracking-wide text-[var(--t-fg)]">
                {cat.category}
              </h3>
              <span className="font-[family-name:var(--font-mono)] text-[10px] tabular-nums text-[var(--t-fg-dim)]">
                {cat.items.length}
              </span>
            </div>
            <ul className="divide-y divide-[var(--t-grid)]">
              {cat.items.map((s) => (
                <li key={s.name} className="flex items-center gap-2 px-3 py-[7px]">
                  <span className="min-w-0 flex-1 truncate font-[family-name:var(--font-mono)] text-[11px] text-[var(--t-fg)]">
                    {s.name}
                  </span>
                  <span className="w-10 shrink-0">
                    <Meter
                      ratio={
                        s.proficiency === 'advanced'
                          ? 1
                          : s.proficiency === 'intermediate'
                            ? 0.62
                            : 0.32
                      }
                      accent={s.proficiency === 'advanced' ? 'bull' : 'amber'}
                    />
                  </span>
                  <span className="w-5 shrink-0 text-right font-[family-name:var(--font-mono)] text-[10px] tabular-nums text-[var(--t-fg-faint)]">
                    {s.years}
                  </span>
                </li>
              ))}
            </ul>
          </P>
        ))}
      </div>
    </Shell>
  );
}

/* -------------------------------------------------------------------- 04 */

export function ProjectsAct() {
  const cats = projectCategories();
  const all = projects();
  const [active, setActive] = useState(cats[0]?.name ?? 'Data');

  const shown = all.filter((p) => p.category === active).slice(0, 3);
  const remaining = all.length - shown.length;

  return (
    <Shell index={4}>
      {/* Category rail -- a watchlist selector, and the only interactive
          control in the piece, which is what makes it read as an app. */}
      <div data-act-in className="flex flex-wrap items-center gap-2">
        {cats.map((c) => {
          const on = c.name === active;
          return (
            <button
              key={c.name}
              type="button"
              onClick={() => setActive(c.name)}
              className="border px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.12em] transition-colors"
              style={{
                borderColor: on ? accentOf('data') : 'var(--t-grid-strong)',
                color: on ? 'var(--t-bg)' : 'var(--t-fg-dim)',
                background: on ? accentOf('data') : 'transparent',
              }}
            >
              {c.name} <span className="tabular-nums">{c.count}</span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {shown.map((p) => (
          <P key={p.id} className="flex flex-col gap-2">
            <div className="flex items-start justify-between gap-2">
              <span
                className="font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.12em]"
                style={{ color: accentOf('data') }}
              >
                {p.category}
              </span>
              <Candles seed={p.id} bars={9} up={p.featured} />
            </div>
            <h3 className="font-[family-name:var(--font-display)] text-[clamp(15px,1.5vw,19px)] uppercase leading-tight text-[var(--t-fg)]">
              {p.title}
            </h3>
            <p className="line-clamp-3 text-[12.5px] leading-snug text-[var(--t-fg-dim)]">
              {p.description}
            </p>
            <p className="font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.1em] text-[var(--t-fg-faint)]">
              {p.tags.slice(0, 3).join(' · ')}
            </p>
            <div className="mt-auto flex items-center justify-between border-t border-[var(--t-grid)] pt-2">
              <span className="font-[family-name:var(--font-mono)] text-[9px] tabular-nums text-[var(--t-fg-faint)]">
                {p.date}
              </span>
              <span className="flex gap-2">
                {p.github && (
                  <a
                    href={p.github}
                    target="_blank"
                    rel="noopener"
                    className="font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.1em] underline underline-offset-2"
                    style={{ color: accentOf('data') }}
                  >
                    Code
                  </a>
                )}
                {p.client && (
                  <span className="border border-[var(--t-grid-strong)] px-1 font-[family-name:var(--font-mono)] text-[9px] uppercase text-[var(--t-fg-dim)]">
                    Client
                  </span>
                )}
              </span>
            </div>
          </P>
        ))}
      </div>

      <a
        data-act-in
        href="/hero/projects"
        className="group inline-flex w-fit items-center gap-2 border border-[var(--t-grid-strong)] px-3 py-2 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.14em] text-[var(--t-fg)] transition-colors hover:bg-[var(--t-panel)]"
      >
        View all {all.length} projects
        <span className="transition-transform group-hover:translate-x-0.5" style={{ color: accentOf('data') }}>
          &rarr;
        </span>
        <span className="text-[var(--t-fg-faint)]">+{remaining} more</span>
      </a>
    </Shell>
  );
}

/* -------------------------------------------------------------------- 05 */

export function ExperienceAct() {
  const rows = [...workHistory()].reverse();
  return (
    <Shell index={5}>
      <div className="flex flex-col gap-2.5">
        {rows.map((w) => (
          <P key={w.id} className="!p-3">
            <div className="flex items-center gap-3">
              {COMPANY_LOGOS[w.id] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={COMPANY_LOGOS[w.id]}
                  alt=""
                  className="h-9 w-9 shrink-0 border border-[var(--t-grid-strong)] object-cover"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2.5">
                  <h3 className="font-[family-name:var(--font-display)] text-[clamp(14px,1.5vw,19px)] uppercase leading-tight text-[var(--t-fg)]">
                    {w.role}
                  </h3>
                  <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.14em] text-[var(--t-fg-dim)]">
                    {w.short}
                  </span>
                  {w.ongoing && (
                    <span
                      className="font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.14em]"
                      style={{ color: 'var(--t-bull)' }}
                    >
                      ● Live
                    </span>
                  )}
                </div>
                {w.bullets[0] && (
                  <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-[var(--t-fg-dim)]">
                    {w.bullets[0]}
                  </p>
                )}
              </div>
              <div className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
                <span className="whitespace-nowrap font-[family-name:var(--font-mono)] text-[10px] uppercase tabular-nums tracking-[0.12em] text-[var(--t-fg-faint)]">
                  {w.startDate} – {w.endDate}
                </span>
                <Candles seed={w.id} bars={12} up />
              </div>
            </div>
          </P>
        ))}
      </div>
    </Shell>
  );
}

/* -------------------------------------------------------------------- 06 */

export function ContactAct() {
  const links = [
    { label: 'Email', href: `mailto:${profile.email}`, value: profile.email },
    { label: 'GitHub', href: 'https://github.com/thedarianwong', value: 'thedarianwong' },
    {
      label: 'LinkedIn',
      href: 'https://www.linkedin.com/in/thedarianwong',
      value: 'thedarianwong',
    },
  ];
  return (
    <Shell index={6}>
      <p
        data-act-in
        className="max-w-[20ch] font-[family-name:var(--font-display)] text-[clamp(30px,6vw,76px)] uppercase leading-[0.9] text-[var(--t-fg)]"
      >
        Let&rsquo;s build
        <br />
        something.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {links.map((l) => (
          <a
            key={l.label}
            data-act-in
            href={l.href}
            target={l.href.startsWith('http') ? '_blank' : undefined}
            rel="noopener"
            className="group flex items-center justify-between border border-[var(--t-grid-strong)] bg-[var(--t-panel)]/95 px-4 py-3 transition-colors hover:bg-[var(--t-panel-2)]"
          >
            <span className="min-w-0">
              <Label>{l.label}</Label>
              <span className="mt-1 block truncate font-[family-name:var(--font-mono)] text-[12px] text-[var(--t-fg)]">
                {l.value}
              </span>
            </span>
            <span
              className="ml-2 shrink-0 transition-transform group-hover:translate-x-0.5"
              style={{ color: 'var(--t-bull)' }}
            >
              &rarr;
            </span>
          </a>
        ))}
      </div>
    </Shell>
  );
}
