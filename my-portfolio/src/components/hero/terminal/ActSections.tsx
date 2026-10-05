'use client';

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
import { ActHeader, Candles, KpiTile, Label, Meter, Panel, accentOf } from './primitives';

/*
 * The content acts. Everything on screen comes from src/data/*.json -- nothing
 * is written twice, so the page cannot drift out of sync with the resume.
 *
 * Layout rule throughout: one column on mobile, terminal grid from sm up.
 * Rows are reveal targets (data-reveal) that the stage animates in; the
 * markup is static so it is readable with JS off and by screen readers.
 */

const PROFICIENCY_RATIO: Record<string, number> = {
  advanced: 1,
  intermediate: 0.62,
  beginner: 0.32,
};

function Section({
  actIndex,
  children,
}: {
  actIndex: number;
  children: React.ReactNode;
}) {
  const act = ACTS[actIndex];
  return (
    <section
      id={act.id}
      data-act={act.id}
      className="relative mx-auto w-full max-w-6xl scroll-mt-28 px-5 pb-20 pt-28 sm:px-8 sm:pb-28 sm:pt-32"
    >
      <ActHeader code={act.code} title={act.title} brief={act.brief} accent={act.accent} />
      {children}
    </section>
  );
}

/* ----------------------------------------------------------------- PROFILE */

export function ProfileAct() {
  const edu = education()[0];
  return (
    <Section actIndex={1}>
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Panel data-reveal className="flex flex-col justify-between gap-5">
          <div>
            <Label>Summary</Label>
            <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-[var(--t-fg)] sm:text-base">
              {profile.bio}
            </p>
          </div>
          {edu && (
            <div className="border-t border-[var(--t-grid)] pt-4">
              <Label>Education</Label>
              <p className="mt-2 font-[family-name:var(--font-display)] text-lg uppercase leading-tight text-[var(--t-fg)]">
                {edu.degree}, {edu.field}
              </p>
              <p className="mt-1 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--t-fg-dim)]">
                {edu.institution} · {edu.startDate} – {edu.endDate} · {edu.location}
              </p>
            </div>
          )}
        </Panel>

        <div className="grid grid-cols-2 gap-3">
          {kpis().map((k, i) => (
            <div data-reveal key={k.label}>
              <KpiTile
                label={k.label}
                value={k.value}
                note={k.note}
                accent={i % 2 === 0 ? 'bull' : 'amber'}
              />
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}

/* -------------------------------------------------------------- LEADERSHIP */

export function LeadershipAct() {
  const rows = leadership();
  return (
    <Section actIndex={2}>
      <div className="grid gap-4 md:grid-cols-3">
        {rows.map((l) => (
          <Panel data-reveal key={l.id} className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <Label>{l.orgShort}</Label>
              <Candles seed={l.id} bars={10} up />
            </div>
            <div>
              <h3 className="font-[family-name:var(--font-display)] text-xl uppercase leading-tight text-[var(--t-fg)]">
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
          </Panel>
        ))}
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ SKILLS */

export function SkillsAct() {
  const cats = skillCategories();
  return (
    <Section actIndex={3}>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cats.map((cat) => (
          <Panel data-reveal key={cat.category} inset>
            <div className="flex items-baseline justify-between border-b border-[var(--t-grid-strong)] px-4 py-3">
              <h3 className="font-[family-name:var(--font-display)] text-base uppercase tracking-wide text-[var(--t-fg)]">
                {cat.category}
              </h3>
              <span className="font-[family-name:var(--font-mono)] text-[11px] tabular-nums text-[var(--t-fg-dim)]">
                {cat.items.length}
              </span>
            </div>
            <ul className="divide-y divide-[var(--t-grid)]">
              {cat.items.map((s) => (
                <li key={s.name} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="min-w-0 flex-1 truncate font-[family-name:var(--font-mono)] text-[12px] text-[var(--t-fg)]">
                    {s.name}
                  </span>
                  <span className="w-16 shrink-0">
                    <Meter
                      ratio={PROFICIENCY_RATIO[s.proficiency] ?? 0.3}
                      accent={s.proficiency === 'advanced' ? 'bull' : 'amber'}
                    />
                  </span>
                  <span className="w-7 shrink-0 text-right font-[family-name:var(--font-mono)] text-[11px] tabular-nums text-[var(--t-fg-faint)]">
                    {s.years}y
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        ))}
      </div>
    </Section>
  );
}

/* ---------------------------------------------------------------- PROJECTS */

export function ProjectsAct() {
  const rows = projects();
  const cats = projectCategories();
  return (
    <Section actIndex={4}>
      <div data-reveal className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Label>Watchlist</Label>
        {cats.map((c) => (
          <span
            key={c.name}
            className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.12em] text-[var(--t-fg-dim)]"
          >
            {c.name}{' '}
            <span className="tabular-nums text-[var(--t-fg)]">{c.count}</span>
          </span>
        ))}
      </div>

      <Panel inset>
        {/* Desktop: a real table. Mobile: the same rows, stacked. */}
        <div className="hidden grid-cols-[auto_1fr_auto_auto] items-center gap-x-4 border-b border-[var(--t-grid-strong)] px-4 py-2 sm:grid">
          <Label>Cat</Label>
          <Label>Project</Label>
          <Label>Stack</Label>
          <Label>Date</Label>
        </div>
        <ul className="divide-y divide-[var(--t-grid)]">
          {rows.map((p) => (
            <li
              data-reveal
              key={p.id}
              className="grid grid-cols-1 gap-y-1 px-4 py-3 sm:grid-cols-[auto_1fr_auto_auto] sm:items-center sm:gap-x-4"
            >
              <span
                className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.12em] sm:w-24"
                style={{ color: accentOf(p.category === 'Data' ? 'data' : 'amber') }}
              >
                {p.category}
              </span>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-[family-name:var(--font-display)] text-[15px] uppercase leading-tight text-[var(--t-fg)]">
                    {p.title}
                  </h3>
                  {p.client && (
                    <span className="border border-[var(--t-grid-strong)] px-1.5 py-[1px] font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.1em] text-[var(--t-fg-dim)]">
                      Client
                    </span>
                  )}
                  {p.featured && (
                    <span
                      className="px-1.5 py-[1px] font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.1em]"
                      style={{ color: 'var(--t-bull)' }}
                    >
                      ★
                    </span>
                  )}
                </div>
                <p className="mt-0.5 line-clamp-2 max-w-[70ch] text-[12.5px] leading-snug text-[var(--t-fg-dim)]">
                  {p.description}
                </p>
                {(p.github || p.demo) && (
                  <div className="mt-1 flex gap-3">
                    {p.github && (
                      <a
                        href={p.github}
                        target="_blank"
                        rel="noopener"
                        className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.12em] underline underline-offset-2"
                        style={{ color: accentOf('data') }}
                      >
                        Code
                      </a>
                    )}
                    {p.demo && (
                      <a
                        href={p.demo}
                        target="_blank"
                        rel="noopener"
                        className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.12em] underline underline-offset-2"
                        style={{ color: accentOf('data') }}
                      >
                        Demo
                      </a>
                    )}
                  </div>
                )}
              </div>

              <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.1em] text-[var(--t-fg-faint)] sm:max-w-[16rem] sm:text-right">
                {p.tags.slice(0, 3).join(' · ')}
              </span>

              <span className="font-[family-name:var(--font-mono)] text-[10px] tabular-nums text-[var(--t-fg-faint)] sm:text-right">
                {p.date}
              </span>
            </li>
          ))}
        </ul>
      </Panel>
    </Section>
  );
}

/* -------------------------------------------------------------- EXPERIENCE */

export function ExperienceAct() {
  const rows = [...workHistory()].reverse();
  return (
    <Section actIndex={5}>
      <div className="flex flex-col gap-4">
        {rows.map((w) => (
          <Panel data-reveal key={w.id}>
            <div className="grid gap-4 sm:grid-cols-[auto_1fr_auto] sm:items-start">
              <div className="flex items-center gap-3">
                {COMPANY_LOGOS[w.id] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={COMPANY_LOGOS[w.id]}
                    alt=""
                    className="h-10 w-10 border border-[var(--t-grid-strong)] object-cover"
                  />
                )}
                <div className="sm:hidden">
                  <h3 className="font-[family-name:var(--font-display)] text-lg uppercase leading-tight text-[var(--t-fg)]">
                    {w.role}
                  </h3>
                  <Label>{w.short}</Label>
                </div>
              </div>

              <div className="min-w-0">
                <div className="hidden sm:block">
                  <div className="flex flex-wrap items-baseline gap-x-3">
                    <h3 className="font-[family-name:var(--font-display)] text-xl uppercase leading-tight text-[var(--t-fg)]">
                      {w.role}
                    </h3>
                    <span className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.14em] text-[var(--t-fg-dim)]">
                      {w.short}
                    </span>
                    {w.ongoing && (
                      <span
                        className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.14em]"
                        style={{ color: 'var(--t-bull)' }}
                      >
                        ● Live
                      </span>
                    )}
                  </div>
                </div>
                {w.bullets.length > 0 && (
                  <ul className="mt-2 flex flex-col gap-1.5">
                    {w.bullets.map((bullet) => (
                      <li
                        key={bullet}
                        className="relative pl-4 text-[13.5px] leading-relaxed text-[var(--t-fg-dim)] before:absolute before:left-0 before:top-[0.6em] before:h-[3px] before:w-[3px] before:bg-[var(--t-bull)]"
                      >
                        {bullet}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                <span className="whitespace-nowrap font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] tabular-nums text-[var(--t-fg-faint)]">
                  {w.startDate} – {w.endDate}
                </span>
                <Candles seed={w.id} bars={12} up={!w.ongoing ? true : true} />
              </div>
            </div>
          </Panel>
        ))}
      </div>
    </Section>
  );
}

/* ----------------------------------------------------------------- CONTACT */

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
    <Section actIndex={6}>
      <Panel data-reveal className="flex flex-col gap-6">
        <p className="max-w-[46ch] font-[family-name:var(--font-display)] text-[clamp(22px,3.6vw,38px)] uppercase leading-[0.95] text-[var(--t-fg)]">
          Open to data &amp; software engineering roles.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {links.map((l) => (
            <a
              key={l.label}
              href={l.href}
              target={l.href.startsWith('http') ? '_blank' : undefined}
              rel="noopener"
              className="group flex items-center justify-between border border-[var(--t-grid-strong)] bg-[var(--t-panel-2)] px-4 py-3 transition-colors hover:bg-[var(--t-panel)]"
            >
              <span className="min-w-0">
                <Label>{l.label}</Label>
                <span className="mt-1 block truncate font-[family-name:var(--font-mono)] text-[12px] text-[var(--t-fg)]">
                  {l.value}
                </span>
              </span>
              <span
                className="ml-2 shrink-0 font-[family-name:var(--font-mono)] text-sm transition-transform group-hover:translate-x-0.5"
                style={{ color: 'var(--t-bull)' }}
              >
                &rarr;
              </span>
            </a>
          ))}
        </div>
      </Panel>
    </Section>
  );
}
