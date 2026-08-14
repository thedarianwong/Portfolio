'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useStoryUI } from '@/lib/storyUI';
import { resolveSourceRef, type SourceRecord } from '@/lib/storySource';

function renderRecord(record: SourceRecord) {
  if (record.kind === 'experience') {
    const e = record.entry;
    return (
      <>
        <p className="text-xs uppercase tracking-wide text-white/50">{e.type}</p>
        <h3 className="text-xl font-semibold text-white">{e.role}</h3>
        <p className="text-white/70">{e.company} · {e.location}</p>
        <p className="text-sm text-white/50">{e.startDate} – {e.endDate}</p>
        <ul className="mt-3 list-disc space-y-1 pl-4 text-sm text-white/80">
          {e.description.map((line) => <li key={line}>{line}</li>)}
        </ul>
      </>
    );
  }
  if (record.kind === 'project') {
    const p = record.entry;
    return (
      <>
        <p className="text-xs uppercase tracking-wide text-white/50">{p.category}</p>
        <h3 className="text-xl font-semibold text-white">{p.title}</h3>
        <p className="text-sm text-white/80">{p.longDescription}</p>
        <p className="mt-2 text-xs text-white/50">{p.tags.join(' · ')}</p>
      </>
    );
  }
  const ed = record.entry;
  return (
    <>
      <h3 className="text-xl font-semibold text-white">{ed.degree}, {ed.field}</h3>
      <p className="text-white/70">{ed.institution} · {ed.location}</p>
      <p className="text-sm text-white/50">{ed.startDate} – {ed.endDate}</p>
    </>
  );
}

export default function DetailDrawer() {
  const { activeRef, closeDrawer } = useStoryUI();
  const record = activeRef ? resolveSourceRef(activeRef) : null;

  return (
    <AnimatePresence>
      {record && (
        <motion.div
          className="fixed inset-0 z-[100] flex justify-end"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button
            aria-label="Close details"
            className="absolute inset-0 bg-black/60"
            onClick={closeDrawer}
          />
          <motion.aside
            className="relative h-full w-full max-w-md overflow-y-auto bg-[#141414] p-6"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
          >
            <button
              className="mb-4 text-sm text-white/50 hover:text-white"
              onClick={closeDrawer}
            >
              Close ✕
            </button>
            {renderRecord(record)}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
