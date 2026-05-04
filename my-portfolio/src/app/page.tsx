'use client';

import { motion } from 'framer-motion';
import DollarsLogo from '@/components/animations/DollarsLogo';
import FloatingCircle from '@/components/animations/FloatingCircle';
import AnimatedRings from '@/components/animations/AnimatedRings';
import { useRouter } from 'next/navigation';
import AudioToggle from '@/components/animations/AudioToggle';

export default function LandingPage() {
  const router = useRouter();

  return (
    <main className="relative min-h-screen flex flex-col items-center justify-center
                     bg-[#07000f] text-white overflow-hidden">

      {/* ── Atmosphere orbs ── */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute inset-0 glow-purple" />
        <div className="absolute inset-0 glow-pink" />
      </div>

      {/* ── Centered visual stack ── */}
      <div className="relative flex items-center justify-center w-full max-w-[520px] aspect-square mx-auto z-10">

        {/* Floating circle glow */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2
                        w-full h-full z-0 pointer-events-none">
          <FloatingCircle />
        </div>

        {/* Animated rings */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2
                        w-full h-full z-10 pointer-events-none">
          <AnimatedRings />
        </div>

        {/* Logo */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2
                        w-[60%] h-[30%] flex items-center justify-center z-20">
          <DollarsLogo />
        </div>
      </div>

      {/* ── Enter button ── */}
      <motion.button
        onClick={() => router.push('/home')}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        className="relative mt-10 px-12 py-3.5 rounded-full z-20
                   border border-purple-500/40 text-white/60 text-sm font-semibold tracking-[0.2em] uppercase
                   hover:border-purple-400 hover:text-white
                   hover:shadow-[0_0_24px_rgba(168,85,247,0.25)]
                   transition-all duration-300"
      >
        {/* Subtle inner glow on hover */}
        <span className="absolute inset-0 rounded-full bg-purple-500/0 hover:bg-purple-500/5
                         transition-colors duration-300 pointer-events-none" />
        ENTER
      </motion.button>

      {/* ── "Inspired By:" credit — bottom left ── */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1, delay: 1.2 }}
        className="fixed bottom-5 left-6 z-20 flex flex-col gap-1"
      >
        <p className="text-[9px] tracking-[0.25em] text-white/20 uppercase font-medium">
          Inspired By Durarara!!
        </p>
      </motion.div>

      <AudioToggle />
    </main>
  );
}
