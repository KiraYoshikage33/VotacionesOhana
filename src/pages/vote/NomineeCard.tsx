import { AnimatePresence, motion } from 'motion/react';
import { useRef, useState } from 'react';
import { useLightbox } from '../../components/Lightbox';
import { CARD_STYLE } from '../../lib/colors';
import { mediaUrl } from '../../lib/media';
import type { CategoryColor, PublicNominee } from '../../lib/types';

interface Props {
  nominee: PublicNominee;
  color: CategoryColor;
  rank: number | null; // 1..4 o null
  disabled?: boolean;
  onToggle: () => void;
}

export default function NomineeCard({ nominee: n, color, rank, disabled, onToggle }: Props) {
  const open = useLightbox();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const thumb = n.thumb_url ?? (n.media_type === 'image' ? n.media_url : null);
  const selected = rank !== null;

  const expand = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!n.media_url) return;
    if (n.media_type === 'image') open({ type: 'image', src: n.media_url, alt: n.label });
    if (n.media_type === 'video') open({ type: 'video', src: n.media_url, poster: thumb });
  };

  const toggleAudio = (e: React.MouseEvent) => {
    e.stopPropagation();
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) {
      document.querySelectorAll('audio').forEach((x) => x !== a && x.pause());
      a.play();
    } else a.pause();
  };

  return (
    <motion.button
      layout
      type="button"
      onClick={onToggle}
      disabled={disabled && !selected}
      whileTap={{ scale: 0.96 }}
      className={`group relative flex aspect-[3/4] w-full flex-col overflow-hidden rounded-2xl text-left shadow-lg transition-[box-shadow,opacity,filter] duration-300 ${CARD_STYLE[color].bg} ${
        selected ? 'shadow-2xl ring-4 shadow-black/30 ring-rank' : 'ring-0 hover:ring-2 hover:ring-white/80'
      } ${disabled && !selected ? 'opacity-55 saturate-50' : ''}`}
      aria-pressed={selected}
      aria-label={`${n.label}${selected ? `, posición ${rank}` : ''}`}
    >
      {thumb ? (
        <>
          <img src={mediaUrl(thumb)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/0 to-black/10" />
        </>
      ) : (
        <div className="absolute inset-0 grid place-items-center p-4 pt-12 text-center">
          <span className={`font-extrabold text-balance ${n.label.length > 28 ? 'text-base sm:text-lg' : 'text-lg sm:text-2xl'}`}>{n.label}</span>
        </div>
      )}

      {/* Posición */}
      <div className="absolute top-2.5 left-2.5 z-10">
        <AnimatePresence mode="popLayout" initial={false}>
          {selected ? (
            <motion.span
              key={`r${rank}`}
              initial={{ scale: 0, rotate: -90 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 22 }}
              className="grid h-10 w-10 place-items-center rounded-full bg-rank text-xl font-black text-ink shadow-lg"
            >
              {rank}
            </motion.span>
          ) : (
            <motion.span
              key="empty"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="grid h-10 w-10 place-items-center rounded-full border-2 border-white/0 bg-charcoal/70 text-xl text-white/70 backdrop-blur transition group-hover:border-white"
            >
              +
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {/* Ampliar foto / vídeo */}
      {(n.media_type === 'image' || n.media_type === 'video') && n.media_url && (
        <span
          role="button"
          tabIndex={0}
          onClick={expand}
          onKeyDown={(e) => e.key === 'Enter' && expand(e as unknown as React.MouseEvent)}
          className="absolute top-2.5 right-2.5 z-10 grid h-10 w-10 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition hover:scale-110 hover:bg-black/70"
          aria-label={n.media_type === 'video' ? 'Ver vídeo' : 'Ampliar'}
        >
          {n.media_type === 'video' ? '▶' : '⤢'}
        </span>
      )}

      {n.media_type === 'video' && (
        <span className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-white/25 text-2xl backdrop-blur-sm transition group-hover:scale-110">▶</span>
        </span>
      )}

      {/* Audio */}
      {n.media_type === 'audio' && n.media_url && (
        <>
          <audio ref={audioRef} src={mediaUrl(n.media_url)} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
          <span
            role="button"
            tabIndex={0}
            onClick={toggleAudio}
            onKeyDown={(e) => e.key === 'Enter' && toggleAudio(e as unknown as React.MouseEvent)}
            className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-charcoal/80 px-4 py-2 text-sm font-bold whitespace-nowrap backdrop-blur transition hover:bg-charcoal"
            aria-label={playing ? 'Pausar audio' : 'Escuchar audio'}
          >
            {playing ? (
              <span className="flex h-4 items-end gap-0.5">
                {[0, 1, 2].map((i) => (
                  <motion.span key={i} className="w-1 rounded bg-rank" animate={{ height: ['30%', '100%', '40%'] }} transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }} />
                ))}
              </span>
            ) : (
              '▶'
            )}
            {playing ? 'Pausar' : 'Escuchar'}
          </span>
        </>
      )}

      {thumb && <span className="absolute inset-x-0 bottom-0 z-[1] p-3 text-sm font-bold drop-shadow sm:text-base">{n.label}</span>}
    </motion.button>
  );
}
