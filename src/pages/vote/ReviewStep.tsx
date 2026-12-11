import { motion } from 'motion/react';
import { mediaUrl } from '../../lib/media';
import type { PublicCategory } from '../../lib/types';

interface Props {
  categories: PublicCategory[];
  rankings: Record<string, string[]>;
  abstain: Record<string, boolean>;
  onEdit: (index: number) => void;
}

export default function ReviewStep({ categories, rankings, abstain, onEdit }: Props) {
  return (
    <div>
      <div className="text-center">
        <p className="eyebrow">Último paso</p>
        <h1 className="mt-2 text-4xl font-extrabold sm:text-5xl">Revisa tu papeleta</h1>
        <p className="mx-auto mt-3 max-w-lg text-white/75">Comprueba que todo está como quieres. Cuando la envíes ya no se podrá cambiar.</p>
      </div>
      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        {categories.map((c, i) => {
          const byId = Object.fromEntries(c.nominees.map((n) => [n.id, n]));
          const r = rankings[c.id] ?? [];
          return (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              className="glass rounded-2xl p-4"
            >
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="font-extrabold tracking-wide uppercase">{c.name}</h2>
                <button onClick={() => onEdit(i)} className="shrink-0 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold transition hover:bg-white/25">
                  Cambiar
                </button>
              </div>
              {abstain[c.id] ? (
                <p className="text-sm text-gold">Te abstienes en esta categoría</p>
              ) : (
                <ol className="space-y-1.5">
                  {r.map((id, pos) => {
                    const n = byId[id];
                    const thumb = n?.thumb_url ?? (n?.media_type === 'image' ? n.media_url : null);
                    return (
                      <li key={id} className="flex items-center gap-2 text-sm">
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-rank text-xs font-black text-ink">{pos + 1}</span>
                        {thumb && <img src={mediaUrl(thumb)} alt="" className="h-7 w-7 rounded-md object-cover" />}
                        <span className="truncate">{n?.label}</span>
                        <span className="ml-auto text-xs text-white/50">{4 - pos} pts</span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
