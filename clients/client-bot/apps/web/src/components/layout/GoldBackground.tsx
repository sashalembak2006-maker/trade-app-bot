import { motion } from 'framer-motion';

/** Emerald night club: slow aurora, a thin ring, and a quiet currency grid. */
const MARKS = Array.from({ length: 28 }, (_, i) => {
  const col = i % 4;
  const row = Math.floor(i / 4);
  return {
    x: `${8 + col * 24}%`,
    y: `${6 + row * 14}%`,
    size: 11 + (i % 3) * 3,
    delay: (i % 7) * 0.35,
    baseOpacity: 0.035 + (i % 4) * 0.012,
  };
});

export function GoldBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#03110c]">
      <div className="absolute inset-0 bg-gradient-to-b from-[#052117] via-[#03110c] to-[#010806]" />
      <div className="absolute inset-0 grid-bg opacity-40" />

      <motion.div
        className="absolute -left-16 top-[-10%] h-[420px] w-[420px] rounded-full bg-emerald-400/15 blur-3xl"
        animate={{ x: [0, 40, 0], y: [0, 30, 0], scale: [1, 1.12, 1] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute -right-20 bottom-[-8%] h-[380px] w-[380px] rounded-full bg-teal-300/10 blur-3xl"
        animate={{ x: [0, -30, 0], y: [0, -24, 0], scale: [1.05, 0.92, 1.05] }}
        transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
      />

      <motion.div
        className="absolute left-1/2 top-[18%] h-64 w-64 -translate-x-1/2 rounded-full border border-emerald-300/20"
        animate={{ rotate: 360, scale: [1, 1.06, 1] }}
        transition={{ rotate: { duration: 48, repeat: Infinity, ease: 'linear' }, scale: { duration: 8, repeat: Infinity } }}
      />
      <motion.div
        className="absolute left-1/2 top-[22%] h-40 w-40 -translate-x-1/2 rounded-full border border-emerald-200/15"
        animate={{ rotate: -360 }}
        transition={{ duration: 32, repeat: Infinity, ease: 'linear' }}
      />

      {MARKS.map((d, i) => (
        <motion.span
          key={i}
          className="absolute select-none font-serif leading-none text-emerald-200"
          style={{ left: d.x, top: d.y, fontSize: d.size }}
          animate={{ opacity: [d.baseOpacity, d.baseOpacity * 2.2, d.baseOpacity], y: [0, -8, 0] }}
          transition={{ duration: 6 + (i % 4), repeat: Infinity, delay: d.delay, ease: 'easeInOut' }}
        >
          {i % 3 === 0 ? '◆' : '$'}
        </motion.span>
      ))}

      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(52,211,153,0.16),transparent_55%)]" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/55" />
    </div>
  );
}
