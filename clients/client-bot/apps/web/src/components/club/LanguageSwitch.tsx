import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Language } from '../../types';

const OPTIONS: { id: Language; label: string; flag: string }[] = [
  { id: 'uk', label: 'Українська', flag: '🇺🇦' },
  { id: 'en', label: 'English', flag: '🇬🇧' },
  { id: 'ru', label: 'Русский', flag: '🇷🇺' },
  { id: 'hi', label: 'हिन्दी', flag: '🇮🇳' },
];

export function LanguageSwitch({
  language,
  onChange,
}: {
  language: Language;
  onChange: (language: Language) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = OPTIONS.find((item) => item.id === language) ?? OPTIONS[0];

  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={current.label}
        onClick={() => setOpen((value) => !value)}
        className="flex h-9 items-center gap-1.5 rounded-full border border-[#00E58A]/40 bg-[#06140F] px-2.5 text-[12px] text-[#F5F7F6] shadow-[0_0_16px_rgba(0,229,138,0.12)]"
      >
        <span>{current.flag}</span>
        <span className="tracking-[0.08em]">{current.id.toUpperCase()}</span>
      </button>
      <AnimatePresence>
        {open && (
          <>
            <button type="button" aria-label={current.label} className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />
            <motion.div
              role="listbox"
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="absolute right-0 z-50 mt-2 w-44 overflow-hidden border border-[#00E58A]/45 bg-[#06140F] shadow-[0_16px_40px_rgba(0,229,138,0.2)]"
            >
              {OPTIONS.map((item) => {
                const active = item.id === language;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      onChange(item.id);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center gap-2 px-3 py-2.5 text-left text-[13px] ${
                      active ? 'bg-[#00E58A]/15 text-[#00E58A]' : 'text-[#F5F7F6]'
                    }`}
                  >
                    <span>{item.flag}</span>
                    <span>{item.label}</span>
                    {active && <span className="ml-auto h-1.5 w-1.5 bg-[#00E58A] shadow-[0_0_8px_#00E58A]" />}
                  </button>
                );
              })}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
