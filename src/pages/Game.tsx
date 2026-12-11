import { motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Confetti from '../components/Confetti';
import { members } from '../content/site';
import { LOGO_URL } from '../lib/brand';
import { mediaUrl } from '../lib/media';

interface Card {
  id: number;
  img: string;
  flipped: boolean;
  matched: boolean;
}

const BEST_KEY = 'ohana:memory-best';

function deal(): Card[] {
  const imgs = members.flatMap((m) => [m.card, m.card]);
  for (let i = imgs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [imgs[i], imgs[j]] = [imgs[j], imgs[i]];
  }
  return imgs.map((img, id) => ({ id, img, flipped: false, matched: false }));
}

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export default function Game() {
  const [cards, setCards] = useState<Card[]>(deal);
  const [open, setOpen] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const [best, setBest] = useState<number | null>(() => Number(localStorage.getItem(BEST_KEY)) || null);
  const won = cards.every((c) => c.matched);

  useEffect(() => {
    if (!started || won) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [started, won]);

  useEffect(() => {
    if (won && started && (!best || seconds < best)) {
      setBest(seconds);
      localStorage.setItem(BEST_KEY, String(seconds));
    }
  }, [won]); // eslint-disable-line react-hooks/exhaustive-deps

  const restart = useCallback(() => {
    setCards(deal());
    setOpen([]);
    setMoves(0);
    setSeconds(0);
    setStarted(false);
  }, []);

  const flip = (i: number) => {
    const c = cards[i];
    if (c.flipped || c.matched || open.length === 2) return;
    setStarted(true);
    const next = cards.map((x, k) => (k === i ? { ...x, flipped: true } : x));
    const nowOpen = [...open, i];
    setCards(next);
    setOpen(nowOpen);
    if (nowOpen.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = nowOpen;
      if (next[a].img === next[b].img) {
        setTimeout(() => {
          setCards((cs) => cs.map((x, k) => (k === a || k === b ? { ...x, matched: true } : x)));
          setOpen([]);
        }, 350);
      } else {
        setTimeout(() => {
          setCards((cs) => cs.map((x, k) => (k === a || k === b ? { ...x, flipped: false } : x)));
          setOpen([]);
        }, 900);
      }
    }
  };

  return (
    <div className="lattice min-h-dvh bg-brand px-3 pt-6 pb-16 sm:px-6" style={{ paddingTop: 'max(1.5rem, env(safe-area-inset-top))' }}>
      {won && <Confetti />}
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="btn-ghost px-4 py-2 text-sm">
            ← Inicio
          </Link>
          <h1 className="text-xl font-extrabold tracking-wide sm:text-2xl">Parejas Ohana</h1>
          <div className="flex gap-2 text-sm font-bold tabular-nums">
            <span className="glass rounded-full px-3 py-1.5">⏱ {fmt(seconds)}</span>
            <span className="glass rounded-full px-3 py-1.5">🔁 {moves}</span>
          </div>
        </div>
        {best && <p className="mt-2 text-right text-xs text-white/60">Tu récord: {fmt(best)}</p>}

        <div className="mt-6 grid grid-cols-4 gap-2 sm:grid-cols-5 sm:gap-4">
          {cards.map((c, i) => (
            <button key={c.id} onClick={() => flip(i)} className="aspect-[5/7] [perspective:800px]" aria-label={c.flipped || c.matched ? 'Carta descubierta' : 'Carta boca abajo'}>
              <motion.div
                className="relative h-full w-full [transform-style:preserve-3d]"
                animate={{ rotateY: c.flipped || c.matched ? 180 : 0, scale: c.matched ? 0.94 : 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 22 }}
              >
                <div className="absolute inset-0 overflow-hidden rounded-xl border border-black/40 shadow-lg transition hover:border-white [backface-visibility:hidden]">
                  {/* reverso de la carta con el color de la edición */}
                  <div className="grid h-full w-full place-items-center bg-[radial-gradient(120%_90%_at_50%_30%,var(--brand-600),var(--brand-900))]">
                    <div className="absolute inset-[6%] rounded-lg border border-white/20" />
                    <img src={LOGO_URL} alt="" className="relative w-[72%] drop-shadow-[0_4px_10px_rgb(0_0_0/0.35)]" />
                  </div>
                </div>
                <div
                  className={`absolute inset-0 overflow-hidden rounded-xl shadow-lg [backface-visibility:hidden] [transform:rotateY(180deg)] ${c.matched ? 'ring-4 ring-gold' : ''}`}
                >
                  <img src={mediaUrl(c.img)} alt="" className="h-full w-full object-cover" />
                </div>
              </motion.div>
            </button>
          ))}
        </div>

        {won && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-8 text-center">
            <p className="text-4xl font-extrabold sm:text-5xl">¡Lo lograste comaaaaando!</p>
            <p className="mt-2 text-white/75">
              {fmt(seconds)} y {moves} intentos
            </p>
            <button onClick={restart} className="btn-primary mt-6">
              Jugar otra vez
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
}
