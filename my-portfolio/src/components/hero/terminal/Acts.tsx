'use client';

import { COMPANY_LOGOS } from '@/lib/companyLogos';
import {
  education,
  kpis,
  leadership,
  profile,
  projects,
  skillCategories,
  workHistory,
} from '@/lib/hero/content';
import type { IconType } from 'react-icons';
import { LuArrowUpRight, LuFileText, LuGithub, LuMail } from 'react-icons/lu';
import { PROJECT_SHELVES, fieldOf, lookOf } from '@/lib/hero/categories';
import { Label, Meter, Row, SectionHead, Stat } from './primitives';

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

/**
 * Leadership has no category to borrow colour from, so the three roles carry
 * their own marks -- enough to separate them at a glance without turning a
 * list of people into a chart.
 */
const LEAD_DOTS = ['#0b5ed7', '#7b2ff7', '#0f9d58'];

/** A category's icon at label scale, tinted with its own colour. */
function SkillIcon({ category }: { category: string }) {
  const look = lookOf(category);
  const Icon = look.icon;
  return (
    <Icon
      aria-hidden="true"
      className="h-[15px] w-[15px] shrink-0"
      style={{ color: look.from }}
    />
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
      <SectionHead title="Profile" brief="Who is behind the terminal" />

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
      <SectionHead title="Leadership" brief="Teams built, people backed" />

      <div>
        {items.map((l, i) => (
          <Row key={l.id} rule={i > 0}>
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8">
              <div className="min-w-0">
                <h3 className="flex items-center gap-2.5 text-[19px] font-semibold tracking-[-0.022em] text-[var(--t-fg)] sm:text-[22px]">
                  <span
                    aria-hidden="true"
                    className="h-[7px] w-[7px] shrink-0 rounded-full"
                    style={{ background: LEAD_DOTS[i % LEAD_DOTS.length] }}
                  />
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
      <SectionHead title="Skills" brief="The stack, by depth" tight />

      <div>
        {cats.map((c, i) => (
          <Row key={c.category} rule={i > 0} className="!py-3 sm:!py-4">
            <div className="flex items-baseline justify-between gap-6">
              <h3 className="flex items-baseline gap-2.5 text-[17px] font-semibold tracking-[-0.02em] text-[var(--t-fg)] sm:text-[20px]">
                <SkillIcon category={c.category} />
                {c.category}
              </h3>
              <span className="font-[family-name:var(--font-mono)] text-[11px] tabular-nums text-[var(--t-fg-faint)]">
                {c.items.length}
              </span>
            </div>
            <div className="mt-3">
              <Meter ratio={c.items.length / max} />
            </div>
            <p className="mt-3 text-[13px] leading-[1.55] text-[var(--t-fg-dim)] sm:text-[13.5px]">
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
  const all = projects();

  return (
    <Act wide>
      <SectionHead title="Projects" brief="Shipped, and still running" tight />

      <div className="flex flex-col gap-5 sm:gap-6">
        {PROJECT_SHELVES.map((shelf) => {
          const items = all
            .filter((p) => shelf.categories.includes(p.category))
            .sort((a, b) => Number(b.featured) - Number(a.featured) || b.year - a.year);
          if (items.length === 0) return null;

          return (
            <section key={shelf.title} data-act-in>
              <div className="mb-2.5 flex items-baseline gap-2.5">
                <h3 className="text-[14px] font-semibold tracking-[-0.015em] text-[var(--t-fg)] sm:text-[15px]">
                  {shelf.title}
                </h3>
                <span className="font-[family-name:var(--font-mono)] text-[10px] tabular-nums text-[var(--t-fg-faint)]">
                  {items.length}
                </span>
              </div>

              {/* Landscape tiles on a shelf. Scrolling sideways shows depth
                  without spending vertical space the act does not have.
                  scroll-pl matches the inset: scroll-snap otherwise aligns the
                  first tile to the container edge and swallows the padding,
                  leaving the tiles flush while the heading sits indented. */}
              <div className="rail-x -mx-6 flex gap-3 overflow-x-auto px-6 pb-2 scroll-pl-6 sm:-mx-10 sm:scroll-pl-10 sm:px-10">
                {items.map((p) => {
                  const look = lookOf(p.category);
                  const Icon = look.icon;
                  return (
                    <article
                      key={p.id}
                      title={p.description}
                      className="group relative flex h-[122px] w-[204px] shrink-0 flex-col justify-end overflow-hidden rounded-[13px] p-3.5 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 sm:h-[132px] sm:w-[226px]"
                      style={{ background: fieldOf(p.category) }}
                    >
                      <Icon
                        aria-hidden="true"
                        className="absolute right-3 top-3 h-[26px] w-[26px] opacity-40 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110"
                        style={{ color: look.ink }}
                      />
                      {/* A floor under the type so a title stays readable over
                          the lighter end of any field. */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3"
                        style={{
                          background:
                            'linear-gradient(to top, rgba(0,0,0,0.45), transparent)',
                        }}
                      />
                      <h4
                        className="relative text-[14px] font-semibold leading-[1.25] tracking-[-0.015em]"
                        style={{ color: look.ink }}
                      >
                        {p.title}
                      </h4>
                      <span
                        className="relative mt-1 font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.12em] opacity-75"
                        style={{ color: look.ink }}
                      >
                        {p.tags[0]} · {p.year}
                      </span>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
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
  const links: Array<{ label: string; value: string; href: string; Icon: IconType }> = [
    {
      label: 'Email',
      value: profile.email,
      href: `mailto:${profile.email}`,
      Icon: LuMail,
    },
  ];
  if (profile.github) {
    links.push({
      label: 'GitHub',
      value: profile.github.replace(/^https?:\/\//, ''),
      href: profile.github,
      Icon: LuGithub,
    });
  }
  if (profile.resumeUrl) {
    links.push({
      label: 'Resume',
      value: 'Download PDF',
      href: profile.resumeUrl,
      Icon: LuFileText,
    });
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
            className="group flex items-center justify-between gap-6 border-b border-[var(--t-grid)] py-4 transition-colors hover:bg-[var(--t-panel-2)]"
          >
            <span className="flex items-center gap-3">
              <l.Icon
                aria-hidden="true"
                className="h-4 w-4 text-[var(--t-fg-faint)] transition-colors group-hover:text-[var(--t-fg)]"
              />
              <Label>{l.label}</Label>
            </span>
            <span className="flex items-center gap-2 truncate text-[15px] tracking-[-0.012em] text-[var(--t-fg)] sm:text-[17px]">
              {l.value}
              <LuArrowUpRight
                aria-hidden="true"
                className="h-3.5 w-3.5 shrink-0 text-[var(--t-fg-faint)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              />
            </span>
          </a>
        ))}
      </div>
    </Act>
  );
}
