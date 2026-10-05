'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';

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

  if (type === 'static' || failed) {
    return (
      <div className="absolute inset-0">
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
