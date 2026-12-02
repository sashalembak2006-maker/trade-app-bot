import { useState } from 'react';
import { motion } from 'framer-motion';
import { ACADEMY, completeAcademyLesson, lessonUnlocked, readAcademyProgress } from '../../services/academy';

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
  const [progress, setProgress] = useState(() => readAcademyProgress());
  const [openId, setOpenId] = useState<string | null>(null);
  const [gained, setGained] = useState(0);
  const lesson = ACADEMY.find((item) => item.id === openId) ?? null;
  const refresh = () => setProgress(readAcademyProgress());

  const finish = () => {
    if (!lesson) return;
    const xp = completeAcademyLesson(lesson.id);
    setGained(xp);
    refresh();
  };

  if (lesson) {
    const done = progress.done.includes(lesson.id);
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
        <button type="button" onClick={() => { setOpenId(null); setGained(0); }} className="text-[11px] tracking-[0.16em] text-[#84958F]">
          ДО СПИСКУ
        </button>
        <div>
          <p className="text-[10px] tracking-[0.22em] text-[#00E58A]">{lesson.kicker} · {lesson.minutes} ХВ</p>
          <h2 className="font-sharp mt-1 text-[1.7rem] leading-none tracking-[0.04em] text-[#F5F7F6]">{lesson.title}</h2>
        </div>
        {lesson.blocks.map((block) => (
          <section key={block.title} className="border border-white/10 bg-[#070d0b] px-4 py-3">
            <p className="text-[13px] text-[#F5F7F6]">{block.title}</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#84958F]">{block.text}</p>
          </section>
        ))}
        {done ? (
          <p className="border border-[#00E58A]/30 px-4 py-3 text-center text-[12px] tracking-[0.12em] text-[#00E58A]">
            Урок уже в профілі{gained > 0 ? ` · +${gained} XP` : ''}
          </p>
        ) : (
          <button type="button" onClick={finish} className="w-full bg-[#00E58A] py-3.5 font-sharp text-sm tracking-[0.12em] text-[#04140e]">
            ЗАВЕРШИТИ УРОК · +{lesson.xp} XP
          </button>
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
          <p className="text-[10px] tracking-[0.22em] text-[#00E58A]">КЛУБ</p>
          <h2 className="font-sharp text-[1.8rem] leading-none tracking-[0.06em] text-[#F5F7F6]">АКАДЕМІЯ</h2>
        </div>
        <div className="text-right">
          <p className="font-sharp text-xl leading-none text-[#F5F7F6]">{progress.total} XP</p>
          <p className="mt-1 text-[10px] tracking-[0.14em] text-[#84958F]">{progress.rank}</p>
        </div>
      </div>
      <div className="h-[2px] bg-white/10">
        <div className="h-full bg-[#00E58A]" style={{ width: `${fill * 100}%` }} />
      </div>
      <p className="text-[12px] leading-relaxed text-[#84958F]">
        П’ять коротких уроків. Наступний відкривається після попереднього. Перший займає кілька хвилин.
      </p>
      {ACADEMY.map((item, index) => {
        const done = progress.done.includes(item.id);
        const locked = !lessonUnlocked(item.id, progress.done);
        return (
          <button
            key={item.id}
            type="button"
            disabled={locked}
            onClick={() => setOpenId(item.id)}
            className={`flex w-full items-center gap-3 border px-3 py-3 text-left ${locked ? 'border-white/10 opacity-50' : 'border-white/15 bg-[#070d0b]'}`}
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center border border-white/15 font-sharp text-sm text-[#F5F7F6]">
              {String(index + 1).padStart(2, '0')}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] text-[#F5F7F6]">{item.title}</span>
              <span className="mt-0.5 block text-[10px] tracking-[0.12em] text-[#84958F]">{item.minutes} ХВ · {item.xp} XP</span>
            </span>
            <Mark done={done} locked={locked} />
          </button>
        );
      })}
    </div>
  );
}
