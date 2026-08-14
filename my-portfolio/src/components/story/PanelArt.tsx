'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useReducedMotionScroll } from '@/lib/gsapScroll';

export default function PanelArt({
  type,
  art,
  poster,
  alt,
  priority = false,
}: {
  type: 'static' | 'video';
  art: string;
  poster?: string;
  alt: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const imgWrapRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotionScroll();

  useEffect(() => {
    if (type !== 'video' || !videoRef.current) return;
    const el = videoRef.current;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.play().catch(() => setFailed(true));
        } else {
          el.pause();
        }
      },
      { threshold: 0.4 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [type]);

  // Slow, subtle Ken Burns drift so a still panel doesn't feel dead while
  // it's the active frame. Frame's overflow-hidden clips the drift.
  // object-cover below is intentional here (not the earlier viewport-crop
  // bug): the frame's aspect-ratio is fixed by Panel.tsx's FRAME_STYLES,
  // not derived from the viewport, so the crop is deterministic and
  // purposeful -- matched per-panel to the shot type the art was made for.
  useGSAP(
    () => {
      if (reducedMotion || (type !== 'static' && !failed) || !imgWrapRef.current) return;
      const tween = gsap.fromTo(
        imgWrapRef.current,
        { scale: 1, xPercent: 0, yPercent: 0 },
        { scale: 1.08, xPercent: -2, yPercent: -1, duration: 18, ease: 'sine.inOut', yoyo: true, repeat: -1 }
      );
      return () => {
        tween.kill();
      };
    },
    { scope: imgWrapRef, dependencies: [reducedMotion, art, type, failed] }
  );

  if (type === 'static' || failed) {
    return (
      <div ref={imgWrapRef} className="absolute inset-0">
        <Image
          src={failed ? '/story/placeholder.svg' : art}
          alt={alt}
          fill
          sizes="(max-width: 640px) 90vw, 512px"
          priority={priority}
          onError={() => setFailed(true)}
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <video
      ref={videoRef}
      poster={poster}
      muted
      loop
      playsInline
      preload="none"
      className="absolute inset-0 h-full w-full object-cover"
      onError={() => setFailed(true)}
    >
      <source src={art} />
    </video>
  );
}
