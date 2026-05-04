'use client';

import { motion } from 'framer-motion';

const FloatingCircle = () => {
  return (
    <motion.div
      className="absolute inset-0 m-auto w-[80%] h-[80%] rounded-full bg-gradient-to-r from-[#A855F7] to-[#EC4899] opacity-0 blur-3xl"
      initial={{ opacity: 0 }}
      animate={{
        opacity: [0, 0.28, 0, 0.28, 0, 0.18],
        backgroundImage: [
          'linear-gradient(to right, #A855F7, #EC4899)',
          'linear-gradient(to right, #EC4899, #A855F7)',
          'linear-gradient(to right, #A855F7, #EC4899)'
        ],
        scale: [1, 1.1, 1],
        rotate: [0, 180, 360],
      }}
      transition={{
        duration: 5,
        ease: "easeInOut",
        times: [0, 0.2, 0.4, 0.6, 0.8, 1]
      }}
    />
  );
};

export default FloatingCircle; 