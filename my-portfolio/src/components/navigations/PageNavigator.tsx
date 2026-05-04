'use client';

import { useRouter, usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  HiHome,
  HiUser,
  HiCode,
  HiBriefcase,
  HiCollection
} from 'react-icons/hi';

const pages = [
  { id: 'about',      name: 'About',      icon: HiUser,       path: '/about' },
  { id: 'skills',     name: 'Skills',     icon: HiCode,       path: '/skills' },
  { id: 'home',       name: 'Home',       icon: HiHome,       path: '/home' },
  { id: 'experience', name: 'Experience', icon: HiBriefcase,  path: '/experience' },
  { id: 'projects',   name: 'Projects',   icon: HiCollection, path: '/projects' },
];

const PageNavigator = () => {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50">
      <div className="glass-effect rounded-full px-4 py-2.5 border border-white/10 shadow-[0_0_30px_rgba(168,85,247,0.08)]">
        <div className="flex items-center gap-1">
          {pages.map((page) => {
            const Icon = page.icon;
            const isActive = pathname === page.path;

            return (
              <motion.button
                key={page.id}
                onClick={() => router.push(page.path)}
                className={`relative p-2.5 rounded-full transition-colors duration-200 ${
                  isActive
                    ? 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
                    : 'text-white/40 hover:text-white/80 hover:bg-purple-500/8'
                }`}
                whileHover={{ scale: 1.12 }}
                whileTap={{ scale: 0.92 }}
                transition={{ type: 'spring', stiffness: 400, damping: 25 }}
              >
                <Icon size={20} />

                {/* Active indicator dot */}
                {isActive && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-purple-400 rounded-full shadow-[0_0_8px_rgba(168,85,247,0.8)]"
                    initial={false}
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  />
                )}

                {/* Tooltip */}
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  whileHover={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.15 }}
                  className="absolute -top-9 left-1/2 -translate-x-1/2 bg-[#07000f] border border-white/10
                             text-white/70 text-[10px] tracking-wide px-2 py-1 rounded whitespace-nowrap
                             pointer-events-none"
                >
                  {page.name}
                </motion.div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};

export default PageNavigator;
