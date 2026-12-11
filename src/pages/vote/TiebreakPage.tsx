import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Confetti from '../../components/Confetti';
import Spinner from '../../components/Spinner';
import { ApiError, ERROR_TEXT, getTiebreaks, submitTiebreak } from '../../lib/api';
import type { LoginResult, PublicTiebreak } from '../../lib/types';
import CodeStep from './CodeStep';
import NomineeCard from './NomineeCard';
import VoteShell, { Panel } from './VoteShell';

export default function TiebreakPage() {
  const [tiebreaks, setTiebreaks] = useState<PublicTiebreak[] | null>(null);
  const [session, setSession] = useState<{ code: string; login: LoginResult } | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [choice, setChoice] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getTiebreaks()
      .then(setTiebreaks)
      .catch(() => setTiebreaks([]));
  }, []);

  if (!tiebreaks) return <Spinner fullscreen />;

  const pending = tiebreaks.filter((t) => !done.has(t.id));

  const vote = async (t: PublicTiebreak) => {
    if (!session) return;
    setBusy(t.id);
    setError(null);
    try {
      await submitTiebreak(session.code, t.id, choice[t.id] ?? []);
      setDone((d) => new Set(d).add(t.id));
    } catch (e) {
      const c = e instanceof ApiError ? e.code : 'network';
      if (c === 'already_voted') setDone((d) => new Set(d).add(t.id));
      else setError(ERROR_TEXT[c] ?? ERROR_TEXT.network);
    } finally {
      setBusy(null);
    }
  };

  return (
    <VoteShell top={<p className="text-right text-xs font-semibold tracking-widest uppercase opacity-70">Desempates</p>} wide={!!session}>
      {tiebreaks.length === 0 ? (
        <Panel className="text-center">
          <div className="text-6xl">⚖️</div>
          <h1 className="mt-4 text-3xl font-extrabold">No hay desempates abiertos</h1>
          <p className="mt-3 text-white/75">Cuando haya un empate que resolver te llegará un aviso y podrás votarlo aquí.</p>
          <Link to="/" className="btn-primary mt-8">
            Volver al inicio
          </Link>
        </Panel>
      ) : !session ? (
        <CodeStep
          title="Desempates: introduce tu código"
          onSuccess={(code, login) => {
            setSession({ code, login });
            setDone(new Set(login.voted_tiebreaks ?? []));
          }}
        />
      ) : pending.length === 0 ? (
        <>
          <Confetti count={60} />
          <Panel className="mx-auto max-w-xl text-center">
            <div className="text-6xl">🙌</div>
            <h1 className="mt-4 text-3xl font-extrabold">¡Desempates votados!</h1>
            <p className="mt-3 text-white/75">Gracias, {session.login.voter?.name}. En cuanto se cierren se sabrá quién pasa.</p>
            <Link to="/" className="btn-primary mt-8">
              Volver al inicio
            </Link>
          </Panel>
        </>
      ) : (
        <div className="space-y-14">
          <div className="text-center">
            <p className="eyebrow">Hola, {session.login.voter?.name}</p>
            <h1 className="mt-2 text-4xl font-extrabold sm:text-5xl">¡Hay empate!</h1>
            <p className="mx-auto mt-3 max-w-lg text-white/75">
              Estos nominados han quedado empatados a puntos. Elige quién se merece {pending.some((t) => t.slots > 1) ? 'las plazas' : 'la plaza'}.
            </p>
            {error && <p className="mt-3 font-semibold text-red-200">{error}</p>}
          </div>
          <AnimatePresence>
            {pending.map((t) => {
              const sel = choice[t.id] ?? [];
              const toggle = (id: string) =>
                setChoice((c) => {
                  const cur = c[t.id] ?? [];
                  if (cur.includes(id)) return { ...c, [t.id]: cur.filter((x) => x !== id) };
                  if (t.slots === 1) return { ...c, [t.id]: [id] };
                  return cur.length < t.slots ? { ...c, [t.id]: [...cur, id] } : c;
                });
              return (
                <motion.section key={t.id} layout exit={{ opacity: 0, scale: 0.95 }} className="glass rounded-[2rem] p-5 sm:p-8">
                  <div className="text-center">
                    <p className="eyebrow">{t.phase === 1 ? 'Pase a la fase final' : 'Ganador de la categoría'}</p>
                    <h2 className="mt-1 text-3xl font-extrabold uppercase">{t.category.name}</h2>
                    <p className="mt-2 text-sm text-white/70">
                      {t.slots === 1 ? 'Elige 1' : `Elige ${t.slots}`} de {t.nominees.length}
                    </p>
                  </div>
                  <div className="mx-auto mt-6 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-3">
                    {t.nominees.map((n) => (
                      <NomineeCard
                        key={n.id}
                        nominee={n}
                        color={t.category.color}
                        rank={sel.includes(n.id) ? (t.slots === 1 ? 1 : sel.indexOf(n.id) + 1) : null}
                        onToggle={() => toggle(n.id)}
                      />
                    ))}
                  </div>
                  <div className="mt-6 text-center">
                    <button onClick={() => vote(t)} disabled={sel.length !== t.slots || busy === t.id} className="btn-primary w-full max-w-xs py-4 text-lg">
                      {busy === t.id ? 'Enviando…' : 'Votar desempate'}
                    </button>
                  </div>
                </motion.section>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </VoteShell>
  );
}
