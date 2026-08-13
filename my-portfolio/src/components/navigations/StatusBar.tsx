'use client';

import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';

const PAGES = [
  { path: '/home',       label: 'HOME' },
  { path: '/about',      label: 'ABOUT' },
  { path: '/skills',     label: 'SKILLS' },
  { path: '/experience', label: 'EXPERIENCE' },
  { path: '/projects',   label: 'PROJECTS' },
];

const SEP = { borderLeft: '1px solid var(--ll-line-dim)' } as const;

export default function StatusBar() {
  const pathname = usePathname();
  const [time, setTime] = useState('');

  useEffect(() => {
    const update = () => {
      const d = new Date();
      const p = (n: number) => String(n).padStart(2, '0');
      setTime(
        `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ` +
        `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
      );
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  const idx = PAGES.findIndex(p => p.path === pathname);
  const page = PAGES[idx] ?? { label: 'SYSTEM' };
  const ch = String(Math.max(idx + 1, 1)).padStart(2, '0');
  const total = String(PAGES.length).padStart(2, '0');

  return (
    <div
      className="h-14 flex items-center justify-between overflow-hidden whitespace-nowrap flex-shrink-0
                 font-mono text-[10.5px] tracking-[0.12em] uppercase select-none"
      style={{ color: 'var(--ll-fg-3)', borderBottom: '1px solid var(--ll-line-dim)' }}
    >
      {/* Left */}
      <div className="flex items-center min-w-0">
        <span
          className="flex items-center gap-2 px-3.5"
          style={{ borderRight: '1px solid var(--ll-line-dim)' }}
        >
          <span
            className="status-dot w-1.5 h-1.5 rounded-full flex-shrink-0"
            style={{ background: 'var(--ll-bull)', boxShadow: '0 0 8px var(--ll-bull)' }}
          />
          LIVE
        </span>
        <span className="px-3.5" style={{ borderRight: '1px solid var(--ll-line-dim)' }}>
          BRK://DARIAN.WONG
        </span>
        <span className="px-3.5">VANCOUVER · BC</span>
      </div>

      {/* Right */}
      <div className="flex items-center">
        <span className="px-3.5" style={SEP}>CH {ch}/{total}</span>
        <span className="px-3.5" style={SEP}>{page.label}</span>
        <span className="pl-3.5 pr-0" style={SEP}>{time}</span>
      </div>
    </div>
  );
}
