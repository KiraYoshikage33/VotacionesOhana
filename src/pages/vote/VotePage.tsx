import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Confetti from '../../components/Confetti';
import Modal from '../../components/Modal';
import Spinner from '../../components/Spinner';
import { ApiError, ERROR_TEXT, submitBallot } from '../../lib/api';
import { useEdition } from '../../lib/edition';
import type { LoginResult } from '../../lib/types';
import CategoryStep, { needed } from './CategoryStep';
import CodeStep from './CodeStep';
import ReviewStep from './ReviewStep';
import RulesStep from './RulesStep';
import StatusScreen from './StatusScreen';
import VoteShell, { Panel } from './VoteShell';

type Step = { kind: 'rules' } | { kind: 'code' } | { kind: 'already' } | { kind: 'cat'; index: number } | { kind: 'review' } | { kind: 'done' };

interface Draft {
  rankings: Record<string, string[]>;
  abstain: Record<string, boolean>;
  index: number;
}

const CODE_KEY = 'ohana:code';

export default function VotePage() {
  const { edition, loading } = useEdition();
  const [params] = useSearchParams();
  const readRulesOnly = params.get('reglas') === '1';

  const [step, setStep] = useState<Step>({ kind: 'rules' });
  const [dir, setDir] = useState(1);
  const [code, setCode] = useState<string>(() => sessionStorage.getItem(CODE_KEY) ?? '');
  const [voter, setVoter] = useState<LoginResult['voter'] | null>(null);
  const [draft, setDraft] = useState<Draft>({ rankings: {}, abstain: {}, index: 0 });
  const [confirm, setConfirm] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const phase = edition?.phase === 'fase1' ? 1 : edition?.phase === 'fase2' ? 2 : null;
  const cats = useMemo(() => edition?.categories ?? [], [edition]);
  const draftKey = edition && voter ? `ohana:draft:${edition.id}:${phase}:${voter.id}` : null;

  // Guardar el borrador para no perder nada si se recarga la página
  useEffect(() => {
    if (draftKey && step.kind !== 'done') localStorage.setItem(draftKey, JSON.stringify(draft));
  }, [draft, draftKey, step.kind]);

  const go = (next: Step, direction = 1) => {
    setDir(direction);
    setStep(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onLogin = (c: string, r: LoginResult) => {
    setCode(c);
    sessionStorage.setItem(CODE_KEY, c);
    setVoter(r.voter ?? null);
    if (r.already_voted) return go({ kind: 'already' });
    const key = `ohana:draft:${edition!.id}:${phase}:${r.voter!.id}`;
    let restored: Draft = { rankings: {}, abstain: {}, index: 0 };
    try {
      const saved = localStorage.getItem(key);
      if (saved) restored = JSON.parse(saved);
    } catch {
      /* borrador corrupto: empezamos de cero */
    }
    // Descarta nominados que ya no existan
    const valid = new Set(cats.flatMap((c) => c.nominees.map((n) => n.id)));
    for (const k of Object.keys(restored.rankings)) restored.rankings[k] = restored.rankings[k].filter((id) => valid.has(id));
    setDraft(restored);
    go({ kind: 'cat', index: Math.min(restored.index ?? 0, cats.length - 1) });
  };

  const send = async () => {
    if (!phase) return;
    setSending(true);
    setError(null);
    try {
      await submitBallot(
        code,
        phase,
        cats.map((c) => ({ category_id: c.id, ranking: draft.abstain[c.id] ? [] : (draft.rankings[c.id] ?? []) })),
      );
      if (draftKey) localStorage.removeItem(draftKey);
      setConfirm(false);
      go({ kind: 'done' });
    } catch (e) {
      const codeErr = e instanceof ApiError ? e.code : 'network';
      setError(ERROR_TEXT[codeErr] ?? ERROR_TEXT.network);
      if (codeErr === 'already_voted') {
        setConfirm(false);
        go({ kind: 'already' });
      }
    } finally {
      setSending(false);
    }
  };

  if (loading) return <Spinner fullscreen />;

  if (readRulesOnly) {
    return (
      <VoteShell>
        <RulesStep editionName={edition?.name ?? 'Premios Ohana'} readOnly />
        <div className="mt-6 text-center">
          <Link to="/" className="btn-ghost">
            ← Volver
          </Link>
        </div>
      </VoteShell>
    );
  }

  if (!phase || !edition) {
    return (
      <VoteShell>
        <StatusScreen edition={edition} />
      </VoteShell>
    );
  }

  const index = step.kind === 'cat' ? step.index : -1;
  const current = index >= 0 ? cats[index] : null;
  const isComplete = (i: number) => {
    const c = cats[i];
    return !!draft.abstain[c.id] || (draft.rankings[c.id]?.length ?? 0) === needed(c);
  };
  const allComplete = cats.every((_, i) => isComplete(i));
  const allAbstained = cats.every((c) => draft.abstain[c.id]);

  const progress =
    step.kind === 'cat' || step.kind === 'review' ? (
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1">
          {cats.map((c, i) => (
            <button
              key={c.id}
              onClick={() => go({ kind: 'cat', index: i }, i > index ? 1 : -1)}
              className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${
                i === index ? 'bg-white' : isComplete(i) ? 'bg-rank/80 hover:bg-rank' : 'bg-white/20 hover:bg-white/40'
              }`}
              aria-label={`Ir a ${c.name}`}
              title={c.name}
            />
          ))}
        </div>
        <span className="shrink-0 text-xs font-bold tabular-nums opacity-80">
          {step.kind === 'review' ? 'Revisión' : `${index + 1}/${cats.length}`}
        </span>
      </div>
    ) : (
      <p className="text-right text-xs font-semibold tracking-widest uppercase opacity-70">{phase === 1 ? 'Fase 1' : 'Fase final'}</p>
    );

  const stepKey = step.kind === 'cat' ? `cat-${step.index}` : step.kind;

  return (
    <VoteShell top={progress} wide={step.kind === 'cat' || step.kind === 'review'}>
      {voter && (step.kind === 'cat' || step.kind === 'review') && (
        <p className="mb-4 text-center text-sm text-white/70">
          Votando como <b className="text-white">{voter.name}</b> · {phase === 1 ? 'Fase 1' : 'Fase final'}
        </p>
      )}

      <AnimatePresence mode="wait" custom={dir}>
        <motion.div
          key={stepKey}
          custom={dir}
          variants={{
            enter: (d: number) => ({ opacity: 0, x: d * 60 }),
            center: { opacity: 1, x: 0 },
            exit: (d: number) => ({ opacity: 0, x: d * -60 }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
          {step.kind === 'rules' && <RulesStep editionName={edition.name} onAccept={() => go({ kind: 'code' })} />}
          {step.kind === 'code' && <CodeStep onSuccess={onLogin} />}
          {step.kind === 'already' && (
            <Panel className="text-center">
              <div className="mb-4 text-6xl">✅</div>
              <h1 className="text-3xl font-extrabold">¡Ya has votado!</h1>
              <p className="mt-3 text-white/80">
                {voter?.name ? `${voter.name}, tu` : 'Tu'} voto de esta fase ya está registrado. Solo se puede votar una vez por fase.
              </p>
              <div className="mt-8 flex flex-col items-center gap-3">
                <Link to="/juego" className="btn-primary w-full max-w-xs">
                  🃏 Jugar mientras tanto
                </Link>
                <Link to="/" className="btn-ghost">
                  Volver al inicio
                </Link>
              </div>
            </Panel>
          )}
          {current && (
            <CategoryStep
              category={current}
              ranking={draft.rankings[current.id] ?? []}
              abstained={!!draft.abstain[current.id]}
              onRanking={(r) => setDraft((d) => ({ ...d, rankings: { ...d.rankings, [current.id]: r } }))}
              onAbstain={(v) => setDraft((d) => ({ ...d, abstain: { ...d.abstain, [current.id]: v } }))}
            />
          )}
          {step.kind === 'review' && (
            <ReviewStep categories={cats} rankings={draft.rankings} abstain={draft.abstain} onEdit={(i) => go({ kind: 'cat', index: i }, -1)} />
          )}
          {step.kind === 'done' && (
            <>
              <Confetti />
              <Panel className="text-center">
                <motion.img
                  src="/media/OhanaTrofeo.webp"
                  alt=""
                  className="mx-auto w-32"
                  initial={{ scale: 0, rotate: -20 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 200, damping: 12, delay: 0.2 }}
                />
                <h1 className="mt-6 text-3xl font-extrabold sm:text-4xl">¡Votos enviados!</h1>
                <p className="mx-auto mt-3 max-w-md text-white/80">
                  {phase === 1
                    ? 'Has terminado la primera fase de la votación. Te avisaremos cuando se abra la fase final: ¡permanece atento!'
                    : 'Has votado en la fase final. Los ganadores se desvelarán en la gala. ¡Gracias y suerte!'}
                </p>
                <p className="mt-2 text-sm text-white/60">Recuerda: tus votos son secretos hasta el final de la gala 🤫</p>
                <div className="mt-8 flex flex-col items-center gap-3">
                  <Link to="/" className="btn-primary w-full max-w-xs">
                    Volver a la página principal
                  </Link>
                  <Link to="/juego" className="btn-ghost">
                    🃏 Jugar al juego de cartas
                  </Link>
                </div>
              </Panel>
            </>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Barra inferior de navegación */}
      {(step.kind === 'cat' || step.kind === 'review') && (
        <div
          className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-brand-900/80 backdrop-blur-xl"
          style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        >
          <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 pt-3">
            <button
              onClick={() => (step.kind === 'review' ? go({ kind: 'cat', index: cats.length - 1 }, -1) : index > 0 && go({ kind: 'cat', index: index - 1 }, -1))}
              disabled={step.kind === 'cat' && index === 0}
              className="btn-ghost border border-white/20 px-5"
            >
              ← Atrás
            </button>
            {step.kind === 'cat' ? (
              <button
                onClick={() => {
                  setDraft((d) => ({ ...d, index: Math.min(index + 1, cats.length - 1) }));
                  go(index === cats.length - 1 ? { kind: 'review' } : { kind: 'cat', index: index + 1 });
                }}
                disabled={!isComplete(index)}
                className="btn-primary flex-1 py-3.5 text-lg"
              >
                {isComplete(index)
                  ? index === cats.length - 1
                    ? 'Revisar papeleta →'
                    : 'Siguiente →'
                  : `Elige ${needed(current!) - (draft.rankings[current!.id]?.length ?? 0)} más`}
              </button>
            ) : (
              <button onClick={() => setConfirm(true)} disabled={!allComplete || allAbstained} className="btn-primary flex-1 py-3.5 text-lg">
                {allAbstained ? 'No puedes abstenerte en todo' : allComplete ? '📨 Enviar mis votos' : 'Faltan categorías'}
              </button>
            )}
          </div>
        </div>
      )}

      <Modal open={confirm} onClose={() => !sending && setConfirm(false)} dismissable={!sending}>
        <div className="text-center">
          <div className="text-5xl">📨</div>
          <h2 className="mt-3 text-2xl font-extrabold">¿Enviar tus votos?</h2>
          <p className="mt-2 text-white/70">Una vez enviados no se pueden cambiar. Solo se puede votar una vez en cada fase.</p>
          {error && <p className="mt-4 text-sm font-semibold text-red-200">{error}</p>}
          <div className="mt-6 flex flex-col gap-3">
            <button onClick={send} disabled={sending} className="btn-primary py-4 text-lg">
              {sending ? 'Enviando…' : 'Sí, enviar'}
            </button>
            <button onClick={() => setConfirm(false)} disabled={sending} className="btn-ghost">
              Revisar otra vez
            </button>
          </div>
        </div>
      </Modal>
    </VoteShell>
  );
}
