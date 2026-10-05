'use client';

import { useState } from 'react';
import { COMPANY_LOGOS } from '@/lib/companyLogos';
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
import { Candles, Label, Meter, Row, SectionHead, Stat } from './primitives';

/*
 * Seven acts, each sized to exactly one viewport.
 *
 * Every act uses the same frame and the same type scale, so moving between
 * them feels like turning a page rather than arriving somewhere new. Content
 * is ranged left against a single margin; nothing is boxed; colour appears
 * only on bull/bear marks and the live indicator.
 */

function Act({
  children,
  wide = false,
}: {
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className={`mx-auto flex h-full w-full flex-col justify-center px-6 sm:px-10 ${
        wide ? 'max-w-[1180px]' : 'max-w-[960px]'
      }`}
    >
      {children}
    </div>
  );
}

/** Green dot + label. The only animated colour on the page. */
function Live({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em]">
      <span
        className="status-dot inline-block h-[5px] w-[5px] rounded-full"
        style={{ background: 'var(--t-bull)' }}
      />
      <span style={{ color: 'var(--t-bull)' }}>{children}</span>
    </span>
  );
}

/* ------------------------------------------------------------------- 00 */

export function HeroAct() {
  const live = workHistory().find((w) => w.ongoing);
  const stats = kpis().slice(0, 3);

  return (
    <Act>
      <div data-act-in>
        <Live>Available 2026</Live>
      </div>

      {/*
        One idea at display size. Apple sets its hero lines at a tight
        negative tracking and a leading just over 1 -- at 90px, default
        tracking is what makes a name look like a headline instead of a
        wordmark.
      */}
      <h1
        data-act-in
        className="mt-6 text-[clamp(44px,8.5vw,96px)] font-semibold leading-[1.02] tracking-[-0.042em] text-[var(--t-fg)]"
      >
        Darian Wong
      </h1>

      <p
        data-act-in
        className="mt-5 max-w-[42ch] text-[clamp(17px,2.2vw,24px)] font-normal leading-[1.4] tracking-[-0.012em] text-[var(--t-fg-dim)]"
      >
        {profile.tagline}. Based in Vancouver, BC.
      </p>

      <div
        data-act-in
        className="mt-12 grid max-w-[34rem] grid-cols-3 gap-6 border-t border-[var(--t-grid)] pt-7 sm:gap-10"
      >
        {stats.map((k) => (
          <Stat key={k.label} label={k.label} value={k.value} />
        ))}
      </div>

      {live && (
        <p
          data-act-in
          className="mt-7 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--t-fg-faint)]"
        >
          Currently at {live.short}
        </p>
      )}
    </Act>
  );
}

/* ------------------------------------------------------------------- 01 */

export function ProfileAct() {
  const edu = education()[0];
  return (
    <Act>
      <SectionHead code="01" title="Profile" brief="Who is behind the terminal" />

      <p
        data-act-in
        className="max-w-[58ch] text-[clamp(17px,2vw,22px)] font-normal leading-[1.5] tracking-[-0.012em] text-[var(--t-fg)]"
      >
        {profile.bio}
      </p>

      {edu && (
        <div
          data-act-in
          className="mt-10 border-t border-[var(--t-grid)] pt-6 sm:mt-14"
        >
          <Label>Education</Label>
          <p className="mt-3 text-[17px] font-semibold tracking-[-0.02em] text-[var(--t-fg)] sm:text-[19px]">
            {edu.degree}
            {edu.field ? `, ${edu.field}` : ''}
          </p>
          <p className="mt-1.5 text-[14px] text-[var(--t-fg-dim)] sm:text-[15px]">
            {edu.institution} · {edu.startDate} – {edu.endDate}
          </p>
        </div>
      )}
    </Act>
  );
}

/* ------------------------------------------------------------------- 02 */

export function LeadershipAct() {
  const items = leadership();
  return (
    <Act>
      <SectionHead code="02" title="Leadership" brief="Teams built, people backed" />

      <div>
        {items.map((l, i) => (
          <Row key={l.id} rule={i > 0}>
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8">
              <div className="min-w-0">
                <h3 className="text-[19px] font-semibold tracking-[-0.022em] text-[var(--t-fg)] sm:text-[22px]">
                  {l.role}
                </h3>
                <p className="mt-1 text-[14px] text-[var(--t-fg-dim)] sm:text-[15px]">
                  {l.org}
                </p>
              </div>
              <span className="shrink-0 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.14em] text-[var(--t-fg-faint)]">
                {l.dates}
              </span>
            </div>
            <p className="mt-3 max-w-[64ch] text-[14px] leading-[1.6] text-[var(--t-fg-dim)] sm:text-[15px]">
              {l.detail}
            </p>
          </Row>
        ))}
      </div>
    </Act>
  );
}

/* ------------------------------------------------------------------- 03 */

export function SkillsAct() {
  const cats = skillCategories();
  const max = cats.reduce((m, c) => Math.max(m, c.items.length), 1);
  return (
    <Act>
      <SectionHead code="03" title="Skills" brief="The stack, by depth" />

      <div>
        {cats.map((c, i) => (
          <Row key={c.category} rule={i > 0} className="sm:py-6">
            <div className="flex items-baseline justify-between gap-6">
              <h3 className="text-[17px] font-semibold tracking-[-0.02em] text-[var(--t-fg)] sm:text-[20px]">
                {c.category}
              </h3>
              <span className="font-[family-name:var(--font-mono)] text-[11px] tabular-nums text-[var(--t-fg-faint)]">
                {String(c.items.length).padStart(2, '0')}
              </span>
            </div>
            <div className="mt-3.5">
              <Meter ratio={c.items.length / max} />
            </div>
            <p className="mt-3.5 text-[13px] leading-[1.6] text-[var(--t-fg-dim)] sm:text-[14px]">
              {c.items.map((s) => s.name).join(' · ')}
            </p>
          </Row>
        ))}
      </div>
    </Act>
  );
}

/* ------------------------------------------------------------------- 04 */

export function ProjectsAct() {
  const cats = projectCategories();
  const [active, setActive] = useState(cats[0]?.name ?? '');
  const all = projects();
  const shown = all.filter((p) => p.category === active).slice(0, 3);
  const total = all.length;

  return (
    <Act wide>
      <SectionHead code="04" title="Projects" brief="Shipped, and still running" />

      {/* Category rail. Underline marks the active one -- no pills, no fills. */}
      <div
        data-act-in
        className="-mx-1 flex flex-wrap gap-x-1 gap-y-1 border-b border-[var(--t-grid)] pb-px"
      >
        {cats.map((c) => {
          const on = c.name === active;
          return (
            <button
              key={c.name}
              type="button"
              onClick={() => setActive(c.name)}
              className="relative px-3 py-2 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.14em] transition-colors"
              style={{ color: on ? 'var(--t-fg)' : 'var(--t-fg-faint)' }}
            >
              {c.name} <span className="tabular-nums">{c.count}</span>
              <span
                aria-hidden="true"
                className="absolute inset-x-2 -bottom-px h-[1.5px] origin-center transition-transform duration-300"
                style={{
                  background: 'var(--t-fg)',
                  transform: on ? 'scaleX(1)' : 'scaleX(0)',
                }}
              />
            </button>
          );
        })}
      </div>

      <div className="mt-2">
        {shown.map((p, i) => (
          <Row key={p.id} rule={i > 0}>
            <div className="flex items-start justify-between gap-6">
              <div className="min-w-0">
                <h3 className="text-[18px] font-semibold tracking-[-0.022em] text-[var(--t-fg)] sm:text-[21px]">
                  {p.title}
                </h3>
                <p className="mt-1.5 max-w-[62ch] text-[14px] leading-[1.6] text-[var(--t-fg-dim)] sm:text-[15px]">
                  {p.description}
                </p>
                <p className="mt-2.5 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.14em] text-[var(--t-fg-faint)]">
                  {p.tags.slice(0, 4).join(' · ')}
                </p>
              </div>
              <div className="hidden shrink-0 items-center gap-4 sm:flex">
                <Candles seed={p.id} bars={14} up={p.featured} />
                <span className="font-[family-name:var(--font-mono)] text-[10px] tabular-nums text-[var(--t-fg-faint)]">
                  {p.year}
                </span>
              </div>
            </div>
          </Row>
        ))}
      </div>

      <p
        data-act-in
        className="mt-6 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.14em] text-[var(--t-fg-dim)]"
      >
        {total} projects in total
      </p>
    </Act>
  );
}

/* ------------------------------------------------------------------- 05 */

export function ExperienceAct() {
  // workHistory() is chronological; a reader wants the current role first.
  const work = [...workHistory()].reverse();
  return (
    <Act>
      <SectionHead
        code="05"
        title="Experience"
        brief="Production systems, real deadlines"
        tight
      />

      <div>
        {work.map((w, i) => {
          const logo = COMPANY_LOGOS[w.id];
          return (
            <Row key={w.id} rule={i > 0} className="!py-3.5 sm:!py-4">
              <div className="flex items-start gap-4 sm:gap-5">
                {logo && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={logo}
                    alt=""
                    aria-hidden="true"
                    className="mt-0.5 h-7 w-7 shrink-0 rounded-[6px] object-contain sm:h-8 sm:w-8"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8">
                    <h3 className="text-[18px] font-semibold tracking-[-0.022em] text-[var(--t-fg)] sm:text-[21px]">
                      {w.role}
                    </h3>
                    <span className="shrink-0 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.14em] text-[var(--t-fg-faint)]">
                      {w.startDate} – {w.endDate}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-3">
                    <span className="text-[14px] text-[var(--t-fg-dim)] sm:text-[15px]">
                      {w.short}
                    </span>
                    {w.ongoing && <Live>Live</Live>}
                  </div>
                  {w.bullets[0] && (
                    <p className="mt-2 max-w-[66ch] text-[13.5px] leading-[1.55] text-[var(--t-fg-dim)] sm:text-[14.5px]">
                      {w.bullets[0]}
                    </p>
                  )}
                </div>
              </div>
            </Row>
          );
        })}
      </div>
    </Act>
  );
}

/* ------------------------------------------------------------------- 06 */

export function ContactAct() {
  /*
   * Built from profile.json only. There is no LinkedIn URL anywhere in the
   * repo, so there is no LinkedIn row -- a fabricated handle would render as
   * a confident dead link, which is worse than an absent one.
   */
  const links: Array<{ label: string; value: string; href: string }> = [
    { label: 'Email', value: profile.email, href: `mailto:${profile.email}` },
  ];
  if (profile.github) {
    links.push({
      label: 'GitHub',
      value: profile.github.replace(/^https?:\/\//, ''),
      href: profile.github,
    });
  }
  if (profile.resumeUrl) {
    links.push({ label: 'Resume', value: 'Download PDF', href: profile.resumeUrl });
  }

  return (
    <Act>
      <div data-act-in>
        <Live>Available 2026</Live>
      </div>

      <h2
        data-act-in
        className="mt-6 max-w-[18ch] text-[clamp(34px,6.5vw,76px)] font-semibold leading-[1.04] tracking-[-0.04em] text-[var(--t-fg)]"
      >
        Let&rsquo;s build something that ships.
      </h2>

      <p
        data-act-in
        className="mt-5 max-w-[42ch] text-[clamp(16px,2vw,21px)] leading-[1.45] tracking-[-0.01em] text-[var(--t-fg-dim)]"
      >
        Open to data and software roles in Vancouver or remote.
      </p>

      <div data-act-in className="mt-12 border-t border-[var(--t-grid)]">
        {links.map((l) => (
          <a
            key={l.label}
            href={l.href}
            target={l.href.startsWith('http') ? '_blank' : undefined}
            rel={l.href.startsWith('http') ? 'noreferrer' : undefined}
            className="group flex items-baseline justify-between gap-6 border-b border-[var(--t-grid)] py-4 transition-opacity hover:opacity-60"
          >
            <Label>{l.label}</Label>
            <span className="truncate text-[15px] tracking-[-0.012em] text-[var(--t-fg)] sm:text-[17px]">
              {l.value}
            </span>
          </a>
        ))}
      </div>
    </Act>
  );
}
