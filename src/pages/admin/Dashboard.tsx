import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { applyFinalists, computeResults, PUSH_TEMPLATES, sendPush, setPhase, type PushMessage } from '../../lib/admin';
import { PHASES, type Phase } from '../../lib/types';
import { useAdmin } from './Admin';
import { Btn, Card, ConfirmBtn, PageTitle, Stat, timeAgo, Toggle } from './ui';

function Ring({ value, total, label }: { value: number; total: number; label: string }) {
  const pct = total ? value / total : 0;
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="flex flex-col items-center">
      <div className="relative h-36 w-36">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
          <circle cx="60" cy="60" r={r} fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="10" />
          <motion.circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke="var(--brand-400)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={c}
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: c * (1 - pct) }}
            transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-3xl font-extrabold tabular-nums">
              {value}
              <span className="text-lg text-white/40">/{total}</span>
            </p>
            <p className="text-xs text-white/50">{Math.round(pct * 100)}%</p>
          </div>
        </div>
      </div>
      <p className="mt-2 text-sm font-semibold text-white/70">{label}</p>
    </div>
  );
}

export default function Dashboard() {
  const { data, reload, toast } = useAdmin();
  const d = data!;
  const [notify, setNotify] = useState(true);
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof applyFinalists>> | null>(null);

  const phaseIdx = PHASES.findIndex((p) => p.id === d.edition.phase);
  const voted = (p: 1 | 2) => new Set(d.ballots.filter((b) => b.phase === p).map((b) => b.voter_id));
  const v1 = voted(1);
  const v2 = voted(2);
  const openTb = d.tiebreaks.filter((t) => t.status === 'abierto');
  const p1Cats = d.categories.filter((c) => c.in_phase1);
  const p2Cats = d.categories.filter((c) => c.in_phase2);
  const finalistsOk = p2Cats.every((c) => {
    const n = d.nominees.filter((x) => x.category_id === c.id && (x.in_phase2 || !c.in_phase1)).length;
    return n >= 2;
  });
  const phase2Ties = useMemo(() => computeResults(d, 2).filter((r) => r.tie && !(r.tiebreak && r.tiebreak.status === 'cerrado')), [d]);

  const maybePush = async (tpl: PushMessage) => {
    if (!notify) return;
    try {
      const r = await sendPush(tpl);
      toast(`Aviso enviado a ${r.sent} dispositivo${r.sent === 1 ? '' : 's'}`);
    } catch (e) {
      toast(`No se pudo enviar el aviso: ${(e as Error).message}`, 'error');
    }
  };

  const move = async (phase: Phase, push?: PushMessage) => {
    await setPhase(d.edition.id, phase);
    toast(`Ahora: ${PHASES.find((p) => p.id === phase)!.label}`);
    await reload();
    if (push && d.edition.is_current) await maybePush(push);
  };

  const closePhase1 = async () => {
    const res = await applyFinalists(d.edition.id);
    await setPhase(d.edition.id, 'entre_fases');
    setSummary(res);
    await reload();
    const ties = res.filter((r) => r.status === 'tie').length;
    toast(ties ? `Finalistas calculados · ${ties} empate${ties > 1 ? 's' : ''} → desempates abiertos` : 'Finalistas calculados sin empates');
    if (ties && d.edition.is_current) await maybePush(PUSH_TEMPLATES[2]);
  };

  const tpl = (i: number) => PUSH_TEMPLATES[i];
  const notifyToggle = <Toggle checked={notify} onChange={setNotify} label="Enviar notificación a todos" />;

  return (
    <div>
      <PageTitle
        title={d.edition.name}
        subtitle={
          <>
            {d.edition.is_current ? 'Edición actual (la que ve la gente)' : 'Esta edición no es la actual: la web pública no la muestra.'}{' '}
            <span className="ml-1 inline-block h-3 w-3 rounded-full align-middle ring-2 ring-white/20" style={{ background: d.edition.theme_color }} />
          </>
        }
        actions={
          <a href="/" target="_blank" rel="noreferrer">
            <Btn>Ver la web ↗</Btn>
          </a>
        }
      />

      {/* Fases */}
      <Card className="mb-6">
        <p className="mb-4 text-xs font-bold tracking-widest text-white/45 uppercase">Estado de la votación</p>
        <div className="relative grid grid-cols-5 gap-1">
          <div className="absolute top-4 right-[10%] left-[10%] h-0.5 bg-white/10" />
          <motion.div
            className="absolute top-4 left-[10%] h-0.5 bg-brand-400"
            initial={false}
            animate={{ width: `${(phaseIdx / (PHASES.length - 1)) * 80}%` }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          />
          {PHASES.map((p, i) => (
            <div key={p.id} className="relative flex flex-col items-center text-center">
              <motion.div
                className={`z-10 grid h-8 w-8 place-items-center rounded-full text-sm font-black ${
                  i < phaseIdx ? 'bg-brand-400 text-white' : i === phaseIdx ? 'bg-white text-ink ring-4 ring-brand-400/50' : 'bg-white/10 text-white/40'
                }`}
                animate={i === phaseIdx ? { scale: [1, 1.12, 1] } : {}}
                transition={{ duration: 2, repeat: Infinity }}
              >
                {i < phaseIdx ? '✓' : i + 1}
              </motion.div>
              <p className={`mt-2 text-xs font-bold sm:text-sm ${i === phaseIdx ? 'text-white' : 'text-white/45'}`}>{p.short}</p>
            </div>
          ))}
        </div>
        <p className="mt-5 text-center text-sm text-white/60">{PHASES[phaseIdx].hint}</p>

        <div className="mt-6 flex flex-col items-center gap-4 border-t border-white/5 pt-6">
          {d.edition.phase === 'cerrada' && (
            <ConfirmBtn
              variant="brand"
              className="px-6 py-3 text-base"
              title="¿Abrir la fase 1?"
              text={`Todos los votantes podrán votar en las ${p1Cats.length} categorías de la fase 1.`}
              extra={<div className="mt-4">{notifyToggle}</div>}
              disabled={!p1Cats.length || !d.voters.length}
              onConfirm={() => move('fase1', tpl(1))}
            >
              🗳️ Abrir fase 1
            </ConfirmBtn>
          )}
          {d.edition.phase === 'fase1' && (
            <ConfirmBtn
              variant="brand"
              className="px-6 py-3 text-base"
              title="¿Cerrar la fase 1 y calcular los finalistas?"
              text={
                <>
                  Han votado {v1.size} de {d.voters.length}. Se cerrará la votación, pasarán los 4 con más puntos de cada categoría y, si hay empate en el corte, se abrirá un
                  desempate automáticamente.
                </>
              }
              extra={<div className="mt-4">{notifyToggle}</div>}
              onConfirm={closePhase1}
            >
              🏁 Cerrar fase 1 y calcular finalistas
            </ConfirmBtn>
          )}
          {d.edition.phase === 'entre_fases' && (
            <>
              {openTb.length > 0 && (
                <Link to="/admin/desempates" className="w-full max-w-xl rounded-2xl bg-gold/15 p-4 text-center text-sm text-gold ring-1 ring-gold/30 transition hover:bg-gold/20">
                  ⚖️ Hay {openTb.length} desempate{openTb.length > 1 ? 's' : ''} abierto{openTb.length > 1 ? 's' : ''}. Ciérralos antes de abrir la fase final →
                </Link>
              )}
              <div className="flex flex-wrap justify-center gap-2">
                <ConfirmBtn
                  variant="brand"
                  className="px-6 py-3 text-base"
                  title="¿Abrir la fase final?"
                  text={
                    openTb.length
                      ? '⚠️ Aún hay desempates abiertos: esas categorías no tendrán todos sus finalistas.'
                      : `Se votará en ${p2Cats.length} categorías con sus finalistas.`
                  }
                  extra={<div className="mt-4">{notifyToggle}</div>}
                  disabled={!finalistsOk}
                  onConfirm={() => move('fase2', tpl(3))}
                >
                  🏆 Abrir fase final
                </ConfirmBtn>
                <ConfirmBtn title="¿Recalcular finalistas?" text="Vuelve a calcular quién pasa con los votos de la fase 1 (sustituye los desempates abiertos)." onConfirm={async () => {
                  setSummary(await applyFinalists(d.edition.id));
                  await reload();
                }}>
                  ↻ Recalcular
                </ConfirmBtn>
              </div>
              {!finalistsOk && <p className="text-xs text-red-300">Alguna categoría de la fase final tiene menos de 2 finalistas. Revísalo en Resultados o Categorías.</p>}
            </>
          )}
          {d.edition.phase === 'fase2' && (
            <ConfirmBtn
              variant="brand"
              className="px-6 py-3 text-base"
              title="¿Cerrar la votación?"
              text={`Han votado ${v2.size} de ${d.voters.length} en la fase final. Ya nadie podrá votar.`}
              onConfirm={() => move('finalizada')}
            >
              🔒 Cerrar votación
            </ConfirmBtn>
          )}
          {d.edition.phase === 'finalizada' && (
            <div className="text-center">
              {phase2Ties.length > 0 ? (
                <Link to="/admin/desempates" className="text-gold underline">
                  ⚖️ {phase2Ties.length} categoría{phase2Ties.length > 1 ? 's' : ''} con empate al 1º. Resuélvelo en Desempates →
                </Link>
              ) : (
                <Link to="/admin/resultados">
                  <Btn variant="brand">🏆 Ver ganadores</Btn>
                </Link>
              )}
            </div>
          )}

          <details className="text-center text-xs text-white/40">
            <summary className="cursor-pointer hover:text-white/70">Cambiar de fase manualmente</summary>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {PHASES.map((p) => (
                <Btn key={p.id} variant={p.id === d.edition.phase ? 'primary' : 'soft'} onClick={() => move(p.id)} disabled={p.id === d.edition.phase}>
                  {p.short}
                </Btn>
              ))}
            </div>
          </details>
        </div>
      </Card>

      {summary && (
        <Card className="mb-6">
          <div className="flex items-center justify-between">
            <p className="font-bold">Resultado del cálculo de finalistas</p>
            <Btn variant="ghost" onClick={() => setSummary(null)}>
              ✕
            </Btn>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {summary.map((s) => (
              <div key={s.category_id} className={`rounded-xl px-3 py-2 text-sm ${s.status === 'ok' ? 'bg-green-500/10 text-green-200' : 'bg-gold/15 text-gold'}`}>
                {s.status === 'ok' ? '✓' : '⚖️'} {s.name}
                {s.status === 'tie' && ` · ${s.tied?.length} empatados por ${s.slots} plaza${s.slots === 1 ? '' : 's'}`}
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" delay={0.05}>
          <p className="mb-4 text-xs font-bold tracking-widest text-white/45 uppercase">Participación</p>
          <div className="flex flex-wrap justify-around gap-6">
            <Ring value={v1.size} total={d.voters.length} label="Fase 1" />
            <Ring value={v2.size} total={d.voters.length} label="Fase final" />
          </div>
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            {d.voters.map((v) => {
              const b1 = d.ballots.find((b) => b.voter_id === v.id && b.phase === 1);
              const b2 = d.ballots.find((b) => b.voter_id === v.id && b.phase === 2);
              return (
                <div key={v.id} className="flex items-center gap-3 rounded-xl bg-white/[0.03] px-3 py-2">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand/40 text-sm font-bold">{v.name.slice(0, 1)}</span>
                  <span className="flex-1 truncate text-sm font-semibold">{v.name}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${b1 ? 'bg-green-500/20 text-green-300' : 'bg-white/5 text-white/35'}`} title={b1 ? timeAgo(b1.created_at) : 'Sin votar'}>
                    F1 {b1 ? '✓' : '·'}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${b2 ? 'bg-green-500/20 text-green-300' : 'bg-white/5 text-white/35'}`} title={b2 ? timeAgo(b2.created_at) : 'Sin votar'}>
                    F2 {b2 ? '✓' : '·'}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>

        <div className="space-y-6">
          <Card delay={0.1}>
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Categorías" value={d.categories.length} hint={`${p1Cats.length} en F1 · ${p2Cats.length} en final`} />
              <Stat label="Nominados" value={d.nominees.length} />
              <Stat label="Votantes" value={d.voters.length} />
              <Stat label="Avisos" value={d.subscribers} hint="dispositivos suscritos" />
            </div>
          </Card>
          <Card delay={0.15}>
            <p className="mb-3 text-xs font-bold tracking-widest text-white/45 uppercase">Últimos votos</p>
            {d.ballots.length === 0 ? (
              <p className="text-sm text-white/40">Todavía no ha votado nadie.</p>
            ) : (
              <ul className="space-y-2">
                {[...d.ballots]
                  .sort((a, b) => b.created_at.localeCompare(a.created_at))
                  .slice(0, 8)
                  .map((b) => (
                    <motion.li key={b.id} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-2 text-sm">
                      <span className="h-1.5 w-1.5 rounded-full bg-brand-400" />
                      <span className="font-semibold">{d.voters.find((v) => v.id === b.voter_id)?.name}</span>
                      <span className="text-white/45">votó en {b.phase === 1 ? 'fase 1' : 'la final'}</span>
                      <span className="ml-auto text-xs text-white/35">{timeAgo(b.created_at)}</span>
                    </motion.li>
                  ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
