import { useEffect, useState } from 'react';

function diff(target: number) {
  const ms = Math.max(0, target - Date.now());
  return {
    done: ms === 0,
    d: Math.floor(ms / 86400000),
    h: Math.floor((ms / 3600000) % 24),
    m: Math.floor((ms / 60000) % 60),
    s: Math.floor((ms / 1000) % 60),
  };
}

export default function Countdown({ to, onDone, compact = false }: { to: string; onDone?: () => void; compact?: boolean }) {
  const target = new Date(to).getTime();
  const [t, setT] = useState(() => diff(target));

  useEffect(() => {
    const id = setInterval(() => {
      const next = diff(target);
      setT(next);
      if (next.done) {
        clearInterval(id);
        onDone?.();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [target, onDone]);

  const units = [
    ['días', t.d],
    ['horas', t.h],
    ['min', t.m],
    ['seg', t.s],
  ] as const;

  return (
    <div className={`flex justify-center ${compact ? 'gap-2' : 'gap-3 sm:gap-4'}`} aria-live="polite">
      {units.map(([label, v]) => (
        <div key={label} className={`glass flex flex-col items-center rounded-2xl ${compact ? 'min-w-14 px-2 py-2' : 'min-w-16 px-3 py-3 sm:min-w-20'}`}>
          <span className={`font-extrabold tabular-nums ${compact ? 'text-xl' : 'text-3xl sm:text-4xl'}`}>{String(v).padStart(2, '0')}</span>
          <span className="text-[10px] font-semibold tracking-widest uppercase opacity-70">{label}</span>
        </div>
      ))}
    </div>
  );
}
