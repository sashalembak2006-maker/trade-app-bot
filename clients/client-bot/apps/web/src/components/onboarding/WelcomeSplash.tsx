import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GoldBackground } from '../layout/GoldBackground';
import type { Language } from '../../types';
import { clubCopy } from '../../i18n/club-copy';

const STORAGE_KEY = 'damir-club-welcome-v2';
const AUTO_DISMISS_MS = 4500;

export function welcomeStorageKey(telegramId?: number) {
  return telegramId ? `${STORAGE_KEY}-${telegramId}` : STORAGE_KEY;
}

export function hasSeenWelcome(telegramId?: number) {
  try {
    return sessionStorage.getItem(welcomeStorageKey(telegramId)) === '1';
  } catch {
    return false;
  }
}

export function markWelcomeSeen(telegramId?: number) {
  try {
    sessionStorage.setItem(welcomeStorageKey(telegramId), '1');
  } catch {
    /* private mode */
  }
}

interface WelcomeSplashProps {
  language: Language;
  telegramId?: number;
  onDone: () => void;
}

export function WelcomeSplash({ language, telegramId, onDone }: WelcomeSplashProps) {
  const [visible, setVisible] = useState(true);
  const lines = clubCopy(language);

  const dismiss = useCallback(() => {
    markWelcomeSeen(telegramId);
    setVisible(false);
  }, [telegramId]);

  useEffect(() => {
    const t = setTimeout(dismiss, AUTO_DISMISS_MS);
    return () => clearTimeout(t);
  }, [dismiss]);

  const splash = {
    kicker: lines.welcomeKicker,
    greet: lines.welcomeGreet,
    tap: lines.welcomeTap,
  };

  return (
    <AnimatePresence onExitComplete={onDone}>
      {visible && (
        <motion.button
          type="button"
          aria-label={splash.tap}
          onClick={dismiss}
          className="fixed inset-0 z-[100] flex cursor-pointer items-center justify-center overflow-hidden border-0 bg-transparent p-0"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: 'easeInOut' }}
        >
          <GoldBackground />
          <div className="relative z-10 mx-6 max-w-sm text-center pointer-events-none">
            <motion.p
              className="font-display text-[10px] font-semibold uppercase tracking-[0.45em] text-[#00E58A]/80"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              {splash.kicker}
            </motion.p>
            <motion.h1
              className="font-sharp mt-4 text-[3.1rem] font-semibold uppercase leading-[0.95] tracking-[0.04em] text-white"
              initial={{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
              animate={{ opacity: 1, clipPath: 'inset(0 0 0% 0)' }}
              transition={{ duration: 0.55, delay: 0.15, ease: [0.2, 0.8, 0.2, 1] }}
            >
              {splash.greet}
            </motion.h1>
            <motion.p
              className="mt-8 text-[10px] uppercase tracking-[0.28em] text-[#84958F]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.7, duration: 0.35 }}
            >
              {splash.tap}
            </motion.p>
            <motion.div
              className="mx-auto mt-6 h-px w-20 bg-gradient-to-r from-transparent via-prime-gold/80 to-transparent"
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 1.1, delay: 1.8 }}
            />
          </div>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
