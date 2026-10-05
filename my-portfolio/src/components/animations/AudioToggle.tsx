'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { HiVolumeUp, HiVolumeOff } from 'react-icons/hi';

const AudioToggle = () => {
  // Always initialize to server-safe defaults — sync from localStorage after mount
  const [isMuted, setIsMuted] = useState(true);
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);
  const [showTooltip, setShowTooltip] = useState(false);
  const [hasShownInitialTooltip, setHasShownInitialTooltip] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Sync localStorage state after hydration is complete
  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem('audioMuted');
    if (stored !== null) setIsMuted(JSON.parse(stored));
    setHasShownInitialTooltip(localStorage.getItem('hasShownAudioTooltip') === 'true');
  }, []);

  useEffect(() => {
    if (!mounted) return;

    let audioElement = document.querySelector<HTMLAudioElement>('#global-background-music');

    if (!audioElement) {
      audioElement = new Audio('/durara-ost.mp3');
      audioElement.id = 'global-background-music';
      audioElement.loop = true;
      audioElement.volume = 0.7;
      document.body.appendChild(audioElement);

      audioElement.addEventListener('play', () => {
        localStorage.setItem('audioMuted', 'false');
      });
      audioElement.addEventListener('pause', () => {
        localStorage.setItem('audioMuted', 'true');
      });
    }

    setAudio(audioElement);

    // Sync UI with actual audio state
    setIsMuted(audioElement.paused);

    // Show tooltip once on first visit
    if (audioElement.paused && !hasShownInitialTooltip) {
      const timer = setTimeout(() => {
        setShowTooltip(true);
        setHasShownInitialTooltip(true);
        localStorage.setItem('hasShownAudioTooltip', 'true');
        setTimeout(() => setShowTooltip(false), 4500);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [mounted, hasShownInitialTooltip]);

  useEffect(() => {
    if (!audio) return;
    if (isMuted) {
      audio.pause();
    } else {
      audio.play().catch(() => setIsMuted(true));
    }
  }, [isMuted, audio]);

  const toggleMute = () => {
    setIsMuted(prev => !prev);
    setShowTooltip(false);
  };

  return (
    <div data-audio-toggle className="fixed bottom-6 right-6 z-50">

      {/* Tooltip */}
      <AnimatePresence>
        {showTooltip && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="absolute bottom-14 right-0 mb-2 w-60"
          >
            {/* Gradient border */}
            <div className="p-[1px] rounded-2xl bg-gradient-to-r from-purple-500 to-pink-500">
              <div className="bg-[#07000f]/96 backdrop-blur-md rounded-2xl px-4 py-3 relative">
                {/* Corner brackets */}
                <div className="absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-purple-500/50" />
                <div className="absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r border-purple-500/50" />
                <p className="text-[11px] text-white leading-relaxed tracking-wide">
                  Play music while browsing for the full experience.
                </p>
                {/* Arrow */}
                <div className="absolute -bottom-[5px] right-5 w-2.5 h-2.5
                                bg-[#07000f] rotate-45 border-r border-b border-purple-500/40" />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Button */}
      <motion.button
        onClick={toggleMute}
        onHoverStart={() => isMuted && setShowTooltip(true)}
        onHoverEnd={() => setShowTooltip(false)}
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.93 }}
        className="relative p-3 rounded-full glass-effect
                   text-white/45 hover:text-purple-300
                   hover:border-purple-500/35
                   hover:shadow-[0_0_16px_rgba(168,85,247,0.18)]
                   transition-all duration-200"
      >
        {isMuted ? <HiVolumeOff size={20} /> : <HiVolumeUp size={20} />}

        {/* Pulsing indicator when muted */}
        {isMuted && (
          <motion.div
            className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-purple-400
                       shadow-[0_0_6px_rgba(168,85,247,0.8)]"
            animate={{ scale: [1, 1.35, 1], opacity: [1, 0.5, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
          />
        )}
      </motion.button>
    </div>
  );
};

export default AudioToggle;
