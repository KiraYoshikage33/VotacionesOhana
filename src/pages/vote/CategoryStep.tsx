import { AnimatePresence, motion } from 'motion/react';
import type { PublicCategory } from '../../lib/types';
import NomineeCard from './NomineeCard';
import { mediaUrl } from '../../lib/media';

interface Props {
  category: PublicCategory;
  ranking: string[];
  abstained: boolean;
  onRanking: (r: string[]) => void;
  onAbstain: (v: boolean) => void;
}

export const needed = (c: PublicCategory) => Math.min(4, c.nominees.length);

export default function CategoryStep({ category: c, ranking, abstained, onRanking, onAbstain }: Props) {
  const max = needed(c);
  const full = ranking.length >= max;

  const toggle = (id: string) => {
    if (abstained) onAbstain(false);
    if (ranking.includes(id)) onRanking(ranking.filter((x) => x !== id));
    else if (ranking.length < max) onRanking([...ranking, id]);
  };

  const byId = Object.fromEntries(c.nominees.map((n) => [n.id, n]));

  return (
    <div>
      <div className="text-center">
        <motion.h1
          className="text-[clamp(2rem,8vw,3.75rem)] leading-[0.95] font-extrabold tracking-tight uppercase"
          initial={{ opacity: 0, y: 20, filter: 'blur(8px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        >
          {c.name}
        </motion.h1>
        {c.description && <p className="mx-auto mt-3 max-w-xl text-white/75">{c.description}</p>}
        <p className="mt-3 text-sm text-white/70">
          Toca a tus favoritos en orden: el primero que toques será tu nº 1{max < 4 ? ` (aquí ordenas ${max})` : ''}. Vuelve a tocar para quitarlo.
        </p>
      </div>

      {/* Tu podio */}
      <div className="mx-auto mt-6 grid max-w-2xl gap-2" style={{ gridTemplateColumns: `repeat(${max}, minmax(0, 1fr))` }}>
        {Array.from({ length: max }, (_, i) => {
          const n = byId[ranking[i]];
          const thumb = n?.thumb_url ?? (n?.media_type === 'image' ? n.media_url : null);
          return (
            <button
              key={i}
              type="button"
              disabled={!n}
              onClick={() => n && toggle(n.id)}
              className={`relative flex h-14 items-center gap-2 overflow-hidden rounded-xl px-2 text-left transition ${
                n ? 'bg-white/15 hover:bg-white/25' : 'border-2 border-dashed border-white/25'
              }`}
              aria-label={n ? `Quitar ${n.label} de la posición ${i + 1}` : `Posición ${i + 1} vacía`}
            >
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-black ${n ? 'bg-rank text-ink' : 'bg-white/10 text-white/50'}`}>{i + 1}</span>
              <AnimatePresence mode="wait">
                {n && (
                  <motion.span key={n.id} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="flex min-w-0 items-center gap-2">
                    {thumb && <img src={mediaUrl(thumb)} alt="" className="hidden h-9 w-9 shrink-0 rounded-lg object-cover sm:block" />}
                    <span className="truncate text-xs font-semibold sm:text-sm">{n.label}</span>
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          );
        })}
      </div>

      <div className={`mt-6 grid gap-3 sm:gap-4 ${c.nominees.length <= 4 ? 'mx-auto max-w-4xl grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'}`}>
        {c.nominees.map((n, i) => (
          <motion.div key={n.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
            <NomineeCard
              nominee={n}
              color={c.color}
              rank={ranking.includes(n.id) ? ranking.indexOf(n.id) + 1 : null}
              disabled={full}
              onToggle={() => toggle(n.id)}
            />
          </motion.div>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm">
        {ranking.length > 0 && (
          <button type="button" onClick={() => onRanking([])} className="btn-ghost px-4 py-2 text-sm">
            ↺ Empezar de nuevo
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            onRanking([]);
            onAbstain(!abstained);
          }}
          className={`rounded-full px-4 py-2 font-semibold transition ${abstained ? 'bg-gold text-ink' : 'text-white/60 hover:text-white'}`}
        >
          {abstained ? '✓ Me abstengo en esta categoría' : 'No conozco esta categoría, me abstengo'}
        </button>
      </div>
    </div>
  );
}
