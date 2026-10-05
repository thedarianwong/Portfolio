'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ACTS } from '@/lib/hero/acts';
import { MOBILE_BREAKPOINT } from '@/lib/hero/constants';
import { accentAt } from '@/lib/hero/gl/accent';
import { HERO_OBJECTS, resolveObject, type HeroObjectDef } from '@/lib/hero/gl/objects';
import { createGLRenderer } from '@/lib/hero/gl/renderer';
import type { AdTheme } from '@/lib/hero/theme';

declare global {
  interface Window {
    /** Renders the object at an explicit ambient time. Used by the shot runner. */
    __heroObjectRender?: (time: number) => void;
  }
}

/**
 * Raymarching is per-pixel, so resolution is the only dial that really moves
 * the cost. 0.85 of a capped DPR keeps the specular highlights crisp -- drop
 * much below this and polished metal starts reading as soft plastic.
 */
const RES_SCALE = 0.85;
const RES_SCALE_MOBILE = 0.7;
const DPR_CAP = 1.5;
const DPR_CAP_MOBILE = 1.25;

const ACCENTS = ACTS.map((a) => a.accent);

interface Props {
  theme: AdTheme;
  /** Which candidate to render. Resolved from `?obj=` by the page. */
  variant: HeroObjectDef;
  /** Receives the setter the stage calls on every scroll frame. */
  onReady?: (setActPos: (p: number) => void) => void;
}

/**
 * The hero object: one SDF raymarched in a fragment shader, sitting between
 * the far and near particle passes so the field reads in front of and behind
 * it.
 *
 * It takes the SAME continuous act position the stage and the particle field
 * read, on the same frame. That is the whole reason it can be here at all --
 * an object animating on its own clock is what broke the field transitions
 * the first time around.
 */
export default function HeroObject({ theme, variant, onReady }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const actPos = useRef(0);
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = createGLRenderer(canvas, variant.frag);
    // A failed context or a shader that would not compile: leave the canvas
    // blank rather than tearing down the rest of the page.
    if (!gl) return;

    let w = 0;
    let h = 0;

    const layout = () => {
      const mobile = window.innerWidth < MOBILE_BREAKPOINT;
      const scale = mobile ? RES_SCALE_MOBILE : RES_SCALE;
      const cap = mobile ? DPR_CAP_MOBILE : DPR_CAP;
      w = window.innerWidth;
      h = window.innerHeight;
      gl.resize(w, h, Math.min(window.devicePixelRatio || 1, cap) * scale);
    };

    const draw = (time: number) => {
      gl.draw({
        act: actPos.current,
        time,
        dark: themeRef.current === 'dark' ? 1 : 0,
        accent: accentAt(actPos.current, ACCENTS, themeRef.current),
      });
    };

    layout();
    const onResize = () => {
      layout();
      draw(performance.now() / 1000);
    };
    window.addEventListener('resize', onResize);

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const setActPos = (p: number) => {
        actPos.current = p;
      };
      onReadyRef.current?.(setActPos);
      window.__heroObjectRender = draw;

      let raf = 0;
      const start = performance.now();
      const loop = (now: number) => {
        draw((now - start) / 1000);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);

      return () => {
        cancelAnimationFrame(raf);
        delete window.__heroObjectRender;
      };
    });

    // Reduced motion: one frame, no loop. The object is still there, it just
    // stops moving -- content is not lost, only motion.
    mm.add('(prefers-reduced-motion: reduce)', () => {
      onReadyRef.current?.((p: number) => {
        actPos.current = p;
        draw(0);
      });
      draw(0);
    });

    return () => {
      mm.revert();
      window.removeEventListener('resize', onResize);
      gl.dispose();
    };
  }, [variant.id, variant.frag]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[2] h-full w-full"
    />
  );
}

/**
 * Temporary evaluation chrome: swaps between the three candidates so they can
 * be compared on the real page rather than in isolation. Remove once one is
 * chosen.
 */
export function ObjectSwitcher({
  current,
  onChange,
}: {
  current: HeroObjectDef;
  onChange: (next: HeroObjectDef) => void;
}) {
  return (
    <div className="fixed bottom-5 right-4 z-40 flex flex-col items-end gap-1.5 sm:bottom-7 sm:right-6">
      <span className="font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.16em] text-[var(--t-fg-faint)]">
        {current.pitch}
      </span>
      <div className="flex items-center gap-px border border-[var(--t-grid-strong)] bg-[var(--t-panel)]/90 backdrop-blur-sm">
        {HERO_OBJECTS.map((o, i) => {
          const active = o.id === current.id;
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => onChange(o)}
              aria-pressed={active}
              className="px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.14em] transition-colors"
              style={{
                background: active ? 'var(--t-fg)' : 'transparent',
                color: active ? 'var(--t-bg)' : 'var(--t-fg-dim)',
              }}
            >
              {String(i + 1).padStart(2, '0')} {o.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Reads `?obj=` once on mount. Kept out of render so SSR stays stable. */
export function useObjectVariant(): [HeroObjectDef, (n: HeroObjectDef) => void] {
  const [variant, setVariant] = useState<HeroObjectDef>(HERO_OBJECTS[0]);
  useEffect(() => {
    setVariant(resolveObject(new URLSearchParams(window.location.search).get('obj')));
  }, []);
  return [variant, setVariant];
}
