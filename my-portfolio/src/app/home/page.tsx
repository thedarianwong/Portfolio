'use client';

import { useEffect, useRef, useState } from 'react';
import { FaGithub, FaLinkedin, FaEnvelope } from 'react-icons/fa';
import type { IconType } from 'react-icons';
import AudioToggle from '@/components/animations/AudioToggle';
import PageNavigator from '@/components/navigations/PageNavigator';
import StatusBar from '@/components/navigations/StatusBar';
import CandlestickSparkline from '@/components/home/CandlestickSparkline';
import TickerTape from '@/components/home/TickerTape';
import socialsData from '@/data/socials.json';

const iconMap: Record<string, IconType> = {
  github:   FaGithub,
  linkedin: FaLinkedin,
  email:    FaEnvelope,
};

const DOSSIER = [
  { label: 'LOC',     value: 'Vancouver, BC' },
  { label: 'STATUS',  value: 'Open to Work' },
  { label: 'STACK',   value: 'Data & Fullstack' },
  { label: 'SIGNAL',  value: 'SFU Class of 2026' },
  { label: 'CHANNEL', value: 'Available for hire' },
];

type CursorPos = 'cmd1' | 'name' | 'cmd2' | 'role' | 'cmd3' | 'dossier' | 'done';

const sleep = (ms: number) => new Promise<void>(res => setTimeout(res, ms));

async function typeInto(
  text: string,
  ms: number,
  set: (s: string) => void,
  signal: AbortSignal,
) {
  for (let i = 1; i <= text.length; i++) {
    if (signal.aborted) return;
    set(text.slice(0, i));
    await sleep(ms);
  }
}

function BlinkCursor() {
  return <span className="cursor-blink ml-0.5" style={{ color: 'var(--ll-bull)' }}>▋</span>;
}

export default function HomePage() {
  const [cmd1, setCmd1]           = useState('');
  const [nameText, setNameText]   = useState('');
  const [cmd2, setCmd2]           = useState('');
  const [roleText, setRoleText]   = useState('');
  const [cmd3, setCmd3]           = useState('');
  const [dossierRows, setDossierRows] = useState(0);
  const [showCta, setShowCta]     = useState(false);
  const [cursor, setCursor]       = useState<CursorPos>('cmd1');
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ac = new AbortController();
    const { signal } = ac;

    (async () => {
      await typeInto('> whoami', 75, setCmd1, signal);
      if (signal.aborted) return;
      await sleep(450);

      setCursor('name');
      await typeInto('DARIAN WONG', 65, setNameText, signal);
      if (signal.aborted) return;
      await sleep(300);

      setCursor('cmd2');
      await typeInto('> role', 35, setCmd2, signal);
      if (signal.aborted) return;
      await sleep(300);

      setCursor('role');
      await typeInto('data & fullstack engineer', 30, setRoleText, signal);
      if (signal.aborted) return;
      await sleep(300);

      setCursor('cmd3');
      await typeInto('> cat dossier.txt', 50, setCmd3, signal);
      if (signal.aborted) return;
      await sleep(300);

      setCursor('dossier');
      for (let i = 1; i <= DOSSIER.length; i++) {
        if (signal.aborted) return;
        setDossierRows(i);
        await sleep(80);
      }

      await sleep(220);
      setShowCta(true);
      setCursor('done');
    })();

    return () => ac.abort();
  }, []);

  // Keep terminal body scrolled to bottom as content appears
  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [cmd1, nameText, cmd2, roleText, cmd3, dossierRows, showCta]);

  return (
    <div className="h-dvh flex flex-col overflow-hidden text-white" style={{ background: 'var(--ll-bg-0)', color: 'var(--ll-fg-0)' }}>

      {/* Atmosphere */}
      <div className="fixed inset-0 pointer-events-none z-0" style={{ background: 'var(--ll-bg-0)' }}>
        <CandlestickSparkline />
      </div>

      <StatusBar />

      <main className="relative z-10 flex-1 flex items-center justify-center min-h-0 px-4 pb-40">

        {/* Terminal window */}
        <div
          className="ll-glass-effect rounded-xl overflow-hidden w-full flex flex-col"
          style={{ maxWidth: '820px', maxHeight: '540px' }}
        >

          {/* Titlebar */}
          <div
            className="flex items-center gap-1.5 px-4 py-3 flex-shrink-0"
            style={{ borderBottom: '1px solid var(--ll-line)' }}
          >
            <span className="w-3 h-3 rounded-full bg-[#ff5f57]" />
            <span className="w-3 h-3 rounded-full bg-[#febc2e]" />
            <span className="w-3 h-3 rounded-full bg-[#28c840]" />
            <span className="ml-auto flex items-center gap-2 font-mono text-xs" style={{ color: 'var(--ll-fg-3)' }}>
              <span
                className="status-dot w-1.5 h-1.5 rounded-full"
                style={{ background: 'var(--ll-bull)', boxShadow: '0 0 8px var(--ll-bull)' }}
              />
              [ broker.console ]
            </span>
          </div>

          {/* Body */}
          <div
            ref={bodyRef}
            className="flex-1 overflow-y-auto p-6 min-h-0 space-y-3 font-mono text-sm leading-relaxed"
          >

            {/* > whoami */}
            {cmd1 && (
              <p style={{ color: 'var(--ll-fg-2)' }}>
                {cmd1}{cursor === 'cmd1' && <BlinkCursor />}
              </p>
            )}

            {/* DARIAN WONG */}
            {nameText && (
              <p
                className="font-ledgerDisplay text-3xl tracking-tight leading-none bg-clip-text text-transparent"
                style={{ paddingBottom: '2px', backgroundImage: 'var(--ll-grad-name)' }}
              >
                {nameText}{cursor === 'name' && <BlinkCursor />}
              </p>
            )}

            {/* > role */}
            {cmd2 && (
              <p style={{ color: 'var(--ll-fg-2)' }}>
                {cmd2}{cursor === 'cmd2' && <BlinkCursor />}
              </p>
            )}

            {/* data & fullstack engineer */}
            {roleText && (
              <p style={{ color: 'var(--ll-fg-1)' }}>
                {roleText}{cursor === 'role' && <BlinkCursor />}
              </p>
            )}

            {/* > cat dossier.txt */}
            {cmd3 && (
              <p style={{ color: 'var(--ll-fg-2)' }}>
                {cmd3}{cursor === 'cmd3' && <BlinkCursor />}
              </p>
            )}

            {/* Dossier rows */}
            {dossierRows > 0 && (
              <div className="space-y-1">
                {DOSSIER.slice(0, dossierRows).map((row, i) => (
                  <p key={row.label} className="quote-tick" style={{ color: 'var(--ll-fg-1)' }}>
                    <span className="inline-block w-16" style={{ color: 'var(--ll-amber)' }}>{row.label}</span>
                    <span style={{ color: 'var(--ll-fg-4)' }}> · </span>
                    {row.value}
                    {cursor === 'dossier' && i === dossierRows - 1 && <BlinkCursor />}
                  </p>
                ))}
              </div>
            )}

            {/* CTA pills */}
            {showCta && (
              <div className="flex flex-wrap gap-2.5 pt-2">
                {socialsData.map((social) => {
                  const Icon = iconMap[social.icon] ?? FaEnvelope;
                  const isEmail = social.id === 'email';
                  return (
                    <a
                      key={social.id}
                      href={social.url}
                      target={isEmail ? undefined : '_blank'}
                      rel="noopener noreferrer"
                      className="quote-tick flex items-center gap-2 px-4 py-2 rounded-full ll-glass-effect
                                 text-[11px] font-mono tracking-[0.1em] uppercase
                                 hover:border-[var(--ll-line-acc)]
                                 transition-all duration-200"
                      style={{ color: 'var(--ll-fg-2)' }}
                      onMouseEnter={(e) => (e.currentTarget.style.boxShadow = 'var(--ll-glow-bull)')}
                      onMouseLeave={(e) => (e.currentTarget.style.boxShadow = 'none')}
                    >
                      <span style={{ color: 'var(--ll-bull)' }}>▲</span>
                      <Icon size={12} style={{ color: 'var(--ll-fg-1)' }} />
                      {social.label}
                    </a>
                  );
                })}
              </div>
            )}

          </div>
        </div>

        {/* Ticker tape */}
        <div className="absolute bottom-0 inset-x-0">
          <TickerTape />
        </div>
      </main>

      <PageNavigator />
      <AudioToggle />
    </div>
  );
}
