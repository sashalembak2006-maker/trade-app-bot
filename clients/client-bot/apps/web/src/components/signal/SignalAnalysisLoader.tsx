import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

interface Props {
  steps: string[];
  activeStep: number;
  title: string;
  durationMs?: number;
}

export function SignalAnalysisLoader({ steps, activeStep, title, durationMs = 3500 }: Props) {
  const [progress, setProgress] = useState(1);

  useEffect(() => {
    const started = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const ratio = Math.min(1, (now - started) / durationMs);
      setProgress(Math.max(1, Math.round(ratio * 100)));
      if (ratio < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [durationMs]);

  return (
    <div className="py-2 text-center">
      <div className="relative mx-auto mb-6 h-44 overflow-hidden rounded-[28px] border border-emerald-300/25 bg-[#02140e]">
        <motion.div
          className="absolute inset-x-0 h-16 bg-gradient-to-b from-transparent via-emerald-300/25 to-transparent"
          animate={{ top: ['-20%', '110%'] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }}
        />
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            className="absolute left-1/2 top-1/2 rounded-full border border-emerald-300/25"
            style={{ width: 72 + i * 36, height: 72 + i * 36, marginLeft: -(36 + i * 18), marginTop: -(36 + i * 18) }}
            animate={{ rotate: i % 2 === 0 ? 360 : -360, opacity: [0.25, 0.7, 0.25] }}
            transition={{ duration: 7 + i * 2, repeat: Infinity, ease: 'linear' }}
          />
        ))}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <p className="font-display text-[10px] tracking-[0.42em] text-emerald-200/70">КЛУБ ДАМІРА</p>
          <motion.p
            className="font-display mt-2 text-3xl text-emerald-50"
            animate={{ opacity: [0.55, 1, 0.55] }}
            transition={{ duration: 1.4, repeat: Infinity }}
          >
            {progress}%
          </motion.p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.28em] text-slate-500">аналіз імпульсу</p>
        </div>
      </div>

      <motion.p
        key={title}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-4 font-serif text-lg text-emerald-50"
      >
        {title}
      </motion.p>

      <div className="space-y-2 text-left">
        {steps.map((step, i) => (
          <motion.div
            key={step}
            animate={{ opacity: i <= activeStep ? 1 : 0.35, x: i === activeStep ? 4 : 0 }}
            className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-xs ${
              i === activeStep ? 'border border-emerald-300/30 bg-emerald-400/10 text-emerald-100' : 'text-slate-500'
            }`}
          >
            <span className="font-display text-[10px] text-emerald-300/80">{String(i + 1).padStart(2, '0')}</span>
            <span>{step}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
