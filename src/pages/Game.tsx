import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Confetti from '../components/Confetti';
import Spinner from '../components/Spinner';
import { members } from '../content/site';
import { getGameTop, submitGameScore, type GameScore } from '../lib/api';
import { LOGO_URL } from '../lib/brand';
import { mediaUrl } from '../lib/media';

interface Card {
  id: number;
  img: string;
  flipped: boolean;
  matched: boolean;
}

const PAIRS = members.length;
const BEST_KEY = 'ohana:memory-best-ms';
const NAME_KEY = 'ohana:player';

function deal(): Card[] {
  const imgs = members.flatMap((m) => [m.card, m.card]);
  for (let i = imgs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [imgs[i], imgs[j]] = [imgs[j], imgs[i]];
  }
  return imgs.map((img, id) => ({ id, img, flipped: false, matched: false }));
}

/** 83400 → "01:23.4" */
const fmt = (ms: number) => {
  const t = Math.floor(ms / 100);
  return `${String(Math.floor(t / 600)).padStart(2, '0')}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}`;
};

const MEDALS = ['🥇', '🥈', '🥉'];

function Ranking({ scores, me, loading, error }: { scores: GameScore[]; me: string; loading: boolean; error: boolean }) {
  return (
    <section className="glass mx-auto mt-10 max-w-xl rounded-3xl p-5 sm:p-7" aria-labelledby="ranking-title">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="ranking-title" className="text-lg font-extrabold tracking-wide sm:text-xl">
          Ranking · los más rápidos
        </h2>
        <span className="text-xs text-white/55">mejor marca de cada uno</span>
      </div>
      {loading ? (
        <div className="grid place-items-center py-8">
          <Spinner />
        </div>
      ) : error ? (
        <p className="py-6 text-center text-sm text-white/70">No se ha podido cargar el ranking.</p>
      ) : scores.length === 0 ? (
        <p className="py-6 text-center text-sm text-white/70">Nadie ha puesto su tiempo todavía. ¡Estrénalo tú!</p>
      ) : (
        <ol className="mt-4 flex flex-col gap-1.5">
          <AnimatePresence initial={false}>
            {scores.map((s, i) => {
              const mine = me && s.name.toLowerCase() === me.toLowerCase();
              return (
                <motion.li
                  key={s.name.toLowerCase()}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm tabular-nums sm:text-base ${
                    mine ? 'bg-white text-black' : i < 3 ? 'bg-white/[0.09]' : 'bg-white/[0.04]'
                  }`}
                >
                  <span className="w-8 text-center text-lg font-extrabold">{MEDALS[i] ?? i + 1}</span>
                  <span className="flex-1 truncate font-bold">{s.name}</span>
                  <span className={`text-xs ${mine ? 'text-black/55' : 'text-white/50'}`}>{s.moves} intentos</span>
                  <span className="w-20 text-right font-extrabold">{fmt(s.ms)}</span>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
      )}
    </section>
  );
}

export default function Game() {
  const [cards, setCards] = useState<Card[]>(deal);
  const [open, setOpen] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [finalMs, setFinalMs] = useState<number | null>(null);
  const start = useRef<number | null>(null);
  const [best, setBest] = useState<number | null>(() => Number(localStorage.getItem(BEST_KEY)) || null);
  const [newBest, setNewBest] = useState(false);

  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<number | null>(null);
  const [saveError, setSaveError] = useState('');
  const [scores, setScores] = useState<GameScore[]>([]);
  const [loadingTop, setLoadingTop] = useState(true);
  const [topError, setTopError] = useState(false);

  const won = finalMs !== null && cards.every((c) => c.matched);

  const loadTop = useCallback(() => {
    getGameTop(PAIRS, 10)
      .then((s) => {
        setScores(s);
        setTopError(false);
      })
      .catch(() => setTopError(true))
      .finally(() => setLoadingTop(false));
  }, []);
  useEffect(loadTop, [loadTop]);

  useEffect(() => {
    document.title = 'Juego de cartas · Premios Ohana';
  }, []);

  // Cronómetro visible (el tiempo que cuenta se mide con precisión aparte)
  useEffect(() => {
    if (start.current === null || finalMs !== null) return;
    const id = setInterval(() => setElapsed(performance.now() - start.current!), 100);
    return () => clearInterval(id);
  }, [moves, finalMs]);

  useEffect(() => {
    if (finalMs === null) return;
    setElapsed(finalMs);
    if (!best || finalMs < best) {
      setBest(finalMs);
      setNewBest(true);
      localStorage.setItem(BEST_KEY, String(Math.round(finalMs)));
    }
  }, [finalMs]); // eslint-disable-line react-hooks/exhaustive-deps

  const restart = useCallback(() => {
    setCards(deal());
    setOpen([]);
    setMoves(0);
    setElapsed(0);
    setFinalMs(null);
    setNewBest(false);
    setSaved(null);
    setSaveError('');
    start.current = null;
  }, []);

  const flip = (i: number) => {
    const c = cards[i];
    if (c.flipped || c.matched || open.length === 2 || finalMs !== null) return;
    if (start.current === null) {
      start.current = performance.now();
      setElapsed(0);
    }
    const next = cards.map((x, k) => (k === i ? { ...x, flipped: true } : x));
    const nowOpen = [...open, i];
    setCards(next);
    setOpen(nowOpen);
    if (nowOpen.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = nowOpen;
      if (next[a].img === next[b].img) {
        // la última pareja para el reloj en el momento de destaparla
        if (next.filter((x) => !x.matched).length === 2) setFinalMs(performance.now() - start.current);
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

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim().replace(/\s+/g, ' ');
    if (n.length < 2 || n.length > 20 || finalMs === null) {
      setSaveError('Pon un nombre de 2 a 20 letras');
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      localStorage.setItem(NAME_KEY, n);
      const rank = await submitGameScore(n, Math.round(finalMs), moves, PAIRS);
      setSaved(rank);
      loadTop();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'No se ha podido guardar');
    } finally {
      setSaving(false);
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
            <span className="glass rounded-full px-3 py-1.5">⏱ {fmt(elapsed)}</span>
            <span className="glass rounded-full px-3 py-1.5">🔁 {moves}</span>
          </div>
        </div>
        <div className="mt-2 flex justify-between gap-3 text-xs text-white/60">
          <a href="#ranking-title" className="underline-offset-2 hover:underline">
            Ver ranking ↓
          </a>
          {best && <span>Tu récord: {fmt(best)}</span>}
        </div>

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
              <b className="text-white tabular-nums">{fmt(finalMs ?? 0)}</b> y {moves} intentos{newBest && ' · ¡nuevo récord personal!'}
            </p>

            {saved === null ? (
              <form onSubmit={save} className="mx-auto mt-6 flex max-w-md flex-col gap-2 sm:flex-row">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={20}
                  placeholder="Tu nombre"
                  aria-label="Tu nombre para el ranking"
                  className="glass min-w-0 flex-1 rounded-full px-5 py-3 font-semibold text-white placeholder:text-white/45 focus:ring-2 focus:ring-white/60 focus:outline-none"
                />
                <button type="submit" disabled={saving} className="btn-primary justify-center whitespace-nowrap">
                  {saving ? 'Guardando…' : 'Guardar en el ranking'}
                </button>
              </form>
            ) : (
              <p className="mt-6 text-lg font-bold">
                {saved === 1 ? '👑 ¡Eres el más rápido de todos!' : saved <= 10 ? `Estás el nº ${saved} del ranking` : `Has quedado el nº ${saved}`}
              </p>
            )}
            {saveError && <p className="mt-2 text-sm text-red-200">{saveError}</p>}

            <button onClick={restart} className="btn-ghost mt-5">
              Jugar otra vez
            </button>
          </motion.div>
        )}

        <Ranking scores={scores} me={saved !== null ? name.trim() : ''} loading={loadingTop} error={topError} />
      </div>
    </div>
  );
}
