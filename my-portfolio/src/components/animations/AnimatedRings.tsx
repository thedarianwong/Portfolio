'use client';

import { motion, useAnimation } from 'framer-motion';
import { useEffect } from 'react';

const AnimatedRings = () => {
  const controls = useAnimation();

  useEffect(() => {
    // Initial 10-second animation
    controls.start({
      rotate: [0, 360, 720, 1080], // Three full rotations
      scale: [1, 1.1, 0.9, 1],     // Add scale for more dynamic movement
      transition: {
        duration: 5,
        ease: "easeInOut",
        times: [0, 0.33, 0.66, 1]  // Distribute the rotations over the 10 seconds
      }
    }).then(() => {
      // Continuous rotation after initial animation
      controls.start({
        rotate: 360,
        transition: {
          duration: 2,
          ease: "linear",
          repeat: Infinity
        }
      });
    });
  }, [controls]);

  return (
    <motion.svg
      width="100%"
      height="100%"
      viewBox="0 0 520 520"
      animate={controls}
      initial={{ rotate: 0, scale: 1 }}
      style={{ display: 'block' }}
    >
      <defs>
        <linearGradient id="ring-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
      </defs>
      <circle
        cx="260"
        cy="260"
        r="170"
        stroke="url(#ring-gradient)"
        strokeWidth="14"
        fill="none"
        strokeOpacity="0.7"
      />
      <circle
        cx="260"
        cy="260"
        r="205"
        stroke="url(#ring-gradient)"
        strokeWidth="6"
        fill="none"
        strokeOpacity="0.35"
      />
    </motion.svg>
  );
};

export default AnimatedRings; 