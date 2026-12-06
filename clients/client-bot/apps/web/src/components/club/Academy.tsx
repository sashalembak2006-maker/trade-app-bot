import { useState } from 'react';
import { motion } from 'framer-motion';
import { ACADEMY, completeAcademyLesson, lessonUnlocked, readAcademyProgress } from '../../services/academy';
import { useAppStore } from '../../store/useAppStore';
import { clubCopy } from '../../i18n/club-copy';
import { academyView } from '../../i18n/academy-locale';

function Mark({ done, locked }: { done: boolean; locked: boolean }) {
  if (done) {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#00E58A]" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M5 12.5 10 17 19 7" strokeLinecap="square" />
      </svg>
    );
  }
  if (locked) {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#84958F]" fill="none" stroke="currentColor" strokeWidth="1.6">
        <rect x="6" y="11" width="12" height="8" />
        <path d="M8.5 11V8.5a3.5 3.5 0 0 1 7 0V11" />
      </svg>
    );
  }
  return <span className="block h-1.5 w-1.5 bg-[#00E58A]" />;
}

export function Academy() {
  const language = useAppStore((state) => state.language);
  const copy = clubCopy(language);
  const [progress, setProgress] = useState(() => readAcademyProgress());
  const [openId, setOpenId] = useState<string | null>(null);
  const [gained, setGained] = useState(0);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const lesson = ACADEMY.find((item) => item.id === openId) ?? null;
  const refresh = () => setProgress(readAcademyProgress());

  const finish = () => {
    if (!lesson) return;
    const xp = completeAcademyLesson(lesson.id);
    setGained(xp);
    refresh();
  };

  if (lesson) {
    const view = academyView(lesson, language);
    const done = progress.done.includes(lesson.id);
    const ready = view.quiz.every((item, index) => picks[index] === item.answer);
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
        <button type="button" onClick={() => { setOpenId(null); setGained(0); setPicks({}); }} className="text-[11px] tracking-[0.16em] text-[#84958F]">
          {copy.toList}
        </button>
        <div>
          <p className="text-[10px] tracking-[0.22em] text-[#00E58A]">{view.kicker} · {lesson.minutes} {copy.minutes}</p>
          <h2 className="font-sharp mt-1 text-[1.7rem] leading-none tracking-[0.04em] text-[#F5F7F6]">{view.title}</h2>
        </div>
        {view.blocks.map((block) => (
          <section key={block.title} className="border border-white/10 bg-[#070d0b] px-4 py-3">
            <p className="text-[13px] text-[#F5F7F6]">{block.title}</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#84958F]">{block.text}</p>
          </section>
        ))}
        <p className="text-[10px] tracking-[0.22em] text-[#00E58A]">{copy.questions}</p>
        {view.quiz.map((item, index) => (
          <section key={item.q} className="border border-white/10 bg-[#070d0b] px-4 py-3">
            <p className="text-[13px] text-[#F5F7F6]">{index + 1}. {item.q}</p>
            <div className="mt-2 space-y-2">
              {item.options.map((option, optionIndex) => {
                const picked = picks[index];
                const correct = optionIndex === item.answer && picked === item.answer;
                const wrong = picked === optionIndex && optionIndex !== item.answer;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      if (picks[index] === item.answer) return;
                      setPicks((prev) => ({ ...prev, [index]: optionIndex }));
                    }}
                    className={`w-full border px-3 py-2.5 text-left text-[13px] transition ${
                      correct
                        ? 'border-[#00E58A] bg-[#00E58A]/15 text-[#00E58A] shadow-[0_0_16px_rgba(0,229,138,0.18)]'
                        : wrong
                          ? 'border-rose-300/70 bg-rose-500/10 text-rose-100'
                          : 'border-white/15 text-[#F5F7F6]'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
            {picks[index] != null && picks[index] !== item.answer && (
              <p className="mt-2 text-[12px] text-rose-200">{copy.tryAgain}</p>
            )}
            {picks[index] === item.answer && (
              <p className="mt-2 text-[12px] text-[#00E58A]">{copy.correct}</p>
            )}
          </section>
        ))}
        {done ? (
          <p className="border border-[#00E58A]/30 px-4 py-3 text-center text-[12px] tracking-[0.12em] text-[#00E58A]">
            {copy.lessonDone}{gained > 0 ? ` · +${gained} XP` : ''}
          </p>
        ) : (
          <>
            {!ready && <p className="text-[12px] leading-relaxed text-[#84958F]">{copy.answerToFinish}</p>}
            <button
              type="button"
              disabled={!ready}
              onClick={finish}
              className="w-full bg-[#00E58A] py-3.5 font-sharp text-sm tracking-[0.12em] text-[#04140e] disabled:bg-[#12352a] disabled:text-[#84958F]"
            >
              {copy.finish(lesson.xp)}
            </button>
          </>
        )}
      </motion.div>
    );
  }

  const span = progress.nextRankAt ?? progress.total;
  const fill = span === 0 ? 1 : Math.max(0.04, Math.min(1, progress.total / span));

  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[10px] tracking-[0.22em] text-[#00E58A]">{copy.academyKicker}</p>
          <h2 className="font-sharp text-[1.8rem] leading-none tracking-[0.06em] text-[#F5F7F6]">{copy.academyTitle}</h2>
        </div>
        <div className="text-right">
          <p className="font-sharp text-xl leading-none text-[#F5F7F6]">{progress.total} XP</p>
          <p className="mt-1 text-[10px] tracking-[0.14em] text-[#84958F]">{copy.ranks[progress.rankKey]}</p>
        </div>
      </div>
      <div className="h-[2px] bg-white/10">
        <div className="h-full bg-[#00E58A]" style={{ width: `${fill * 100}%` }} />
      </div>
      <p className="text-[12px] leading-relaxed text-[#84958F]">{copy.academyIntro}</p>
      {ACADEMY.map((item, index) => {
        const view = academyView(item, language);
        const done = progress.done.includes(item.id);
        const locked = !lessonUnlocked(item.id, progress.done);
        return (
          <button
            key={item.id}
            type="button"
            disabled={locked}
            onClick={() => { setOpenId(item.id); setPicks({}); setGained(0); }}
            className={`flex w-full items-center gap-3 border px-3 py-3 text-left ${locked ? 'border-white/10 opacity-50' : 'border-white/15 bg-[#070d0b]'}`}
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center border border-white/15 font-sharp text-sm text-[#F5F7F6]">
              {String(index + 1).padStart(2, '0')}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] text-[#F5F7F6]">{view.title}</span>
              <span className="mt-0.5 block text-[10px] tracking-[0.12em] text-[#84958F]">{item.minutes} {copy.minutes} · {item.xp} XP</span>
            </span>
            <Mark done={done} locked={locked} />
          </button>
        );
      })}
    </div>
  );
}
