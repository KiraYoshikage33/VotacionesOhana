import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { computeResults, createTiebreak, updateNominee, voteMatrix, type CategoryResult } from '../../lib/admin';
import { mediaUrl } from '../../lib/media';
import type { Nominee } from '../../lib/types';
import { useAdmin } from './Admin';
import { Btn, Card, Empty, PageTitle, Toggle } from './ui';

function Thumb({ n, size = 'h-9 w-9' }: { n: Nominee; size?: string }) {
  const src = n.thumb_url ?? (n.media_type === 'image' ? n.media_url : null);
  if (src) return <img src={mediaUrl(src)} alt="" className={`${size} shrink-0 rounded-lg object-cover`} />;
  const icon = n.media_type === 'audio' ? '🎧' : n.media_type === 'video' ? '🎬' : n.label.slice(0, 1).toUpperCase();
  return <span className={`${size} grid shrink-0 place-items-center rounded-lg bg-white/10 text-sm font-bold`}>{icon}</span>;
}

function Bars({ r, phase, compact = false }: { r: CategoryResult; phase: 1 | 2; compact?: boolean }) {
  const max = Math.max(1, ...r.standings.map((s) => s.points));
  const list = compact ? r.standings.slice(0, phase === 1 ? 5 : 4) : r.standings;
  const tied = new Set(r.tie?.nominees.map((n) => n.id));
  return (
    <ol className={compact ? 'space-y-1.5' : 'space-y-2.5'}>
      {list.map((s, i) => {
        const win = phase === 2 && r.winners.some((w) => w.id === s.nominee.id);
        const cutoff = phase === 1 && i === 3 && !compact;
        return (
          <li key={s.nominee.id}>
            <div className="flex items-center gap-3">
              <span className={`w-6 text-right text-sm font-black tabular-nums ${s.place === 1 ? 'text-gold' : 'text-white/40'}`}>{s.place}</span>
              {!compact && <Thumb n={s.nominee} />}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate font-semibold">
                    {win && '👑 '}
                    {s.nominee.label}
                    {tied.has(s.nominee.id) && <span className="ml-2 rounded bg-gold/20 px-1.5 text-[10px] font-bold text-gold">EMPATE</span>}
                    {phase === 1 && s.qualified && !compact && <span className="ml-2 rounded bg-green-500/20 px-1.5 text-[10px] font-bold text-green-300">FINALISTA</span>}
                  </span>
                  <span className="shrink-0 font-bold tabular-nums">
                    {s.points} <span className="text-xs font-normal text-white/40">pts</span>
                  </span>
                </div>
                <div className={`mt-1 overflow-hidden rounded-full bg-white/5 ${compact ? 'h-1.5' : 'h-2.5'}`}>
                  <motion.div
                    className={`h-full rounded-full ${win || (phase === 1 && i < 4) ? 'bg-gradient-to-r from-brand-400 to-brand-200' : 'bg-white/25'}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${(s.points / max) * 100}%` }}
                    transition={{ duration: 0.9, delay: i * 0.05, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
                {!compact && (
                  <p className="mt-0.5 text-[11px] text-white/35">
                    {s.firsts} veces 1º · aparece en {s.votes} papeleta{s.votes === 1 ? '' : 's'}
                  </p>
                )}
              </div>
            </div>
            {cutoff && <div className="my-3 border-t border-dashed border-white/20 text-center text-[10px] tracking-widest text-white/30 uppercase">corte: pasan los 4 primeros</div>}
          </li>
        );
      })}
    </ol>
  );
}

const RANK_COLORS = ['', 'bg-rank text-ink', 'bg-brand-300 text-white', 'bg-brand-600 text-white', 'bg-white/15 text-white'];

function Matrix({ r, phase, hideNames }: { r: CategoryResult; phase: 1 | 2; hideNames: boolean }) {
  const { data } = useAdmin();
  const rows = voteMatrix(data!, phase, r.category.id);
  const noms = r.standings.map((s) => s.nominee).sort((a, b) => a.position - b.position);
  const points = Object.fromEntries(r.standings.map((s) => [s.nominee.id, s.points]));
  return (
    <div className="no-scrollbar overflow-x-auto rounded-2xl border border-white/5">
      <table className="w-full min-w-max border-collapse text-sm">
        <thead>
          <tr className="bg-white/[0.04]">
            <th className="sticky left-0 bg-[#1a1520] px-3 py-2 text-left text-xs font-bold tracking-wider text-white/50 uppercase">Votante</th>
            {noms.map((n) => (
              <th key={n.id} className="px-2 py-2 text-center text-xs font-bold whitespace-nowrap" title={n.label}>
                {n.short_label || n.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((m, i) => (
            <tr key={m.voter.id} className="border-t border-white/5">
              <td className="sticky left-0 bg-[#1a1520] px-3 py-1.5 font-semibold whitespace-nowrap">{hideNames ? `Votante ${i + 1}` : m.voter.name}</td>
              {m.status !== 'voted' ? (
                <td colSpan={noms.length} className="px-3 py-1.5 text-center text-xs text-white/30 italic">
                  {m.status === 'pending' ? 'sin votar' : 'se abstiene'}
                </td>
              ) : (
                noms.map((n) => {
                  const rank = m.ranks[n.id];
                  return (
                    <td key={n.id} className="px-2 py-1.5 text-center">
                      {rank ? <span className={`inline-grid h-7 w-7 place-items-center rounded-full text-xs font-black ${RANK_COLORS[rank]}`}>{rank}</span> : <span className="text-white/15">·</span>}
                    </td>
                  );
                })
              )}
            </tr>
          ))}
          <tr className="border-t-2 border-white/15 bg-brand/30">
            <td className="sticky left-0 bg-brand-900 px-3 py-2 font-extrabold">Total</td>
            {noms.map((n) => (
              <td key={n.id} className="px-2 py-2 text-center font-extrabold tabular-nums">
                {points[n.id]}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function Detail({ r, phase, hideNames, onBack }: { r: CategoryResult; phase: 1 | 2; hideNames: boolean; onBack: () => void }) {
  const { data, reload, toast } = useAdmin();
  const d = data!;
  const [busy, setBusy] = useState(false);
  const openTb = r.tiebreak?.status === 'abierto' ? r.tiebreak : null;

  const startTiebreak = async () => {
    if (!r.tie) return;
    setBusy(true);
    try {
      await createTiebreak({ edition_id: d.edition.id, category_id: r.category.id, phase, nominee_ids: r.tie.nominees.map((n) => n.id), slots: r.tie.slots });
      toast('Desempate creado: ya se puede votar en /desempate');
      await reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
      <button onClick={onBack} className="mb-4 text-sm text-white/50 hover:text-white">
        ← Todas las categorías
      </button>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-widest text-white/40 uppercase">{phase === 1 ? 'Fase 1' : 'Fase final'}</p>
          <h2 className="text-3xl font-extrabold uppercase">{r.category.name}</h2>
          <p className="text-sm text-white/45">
            {r.ballotsCounted} papeleta{r.ballotsCounted === 1 ? '' : 's'} · {r.abstentions} abstencion{r.abstentions === 1 ? '' : 'es'}
          </p>
        </div>
        {r.tie && !openTb && !(r.tiebreak?.status === 'cerrado') && (
          <Btn variant="brand" onClick={startTiebreak} disabled={busy}>
            ⚖️ Abrir desempate ({r.tie.nominees.length} por {r.tie.slots} plaza{r.tie.slots > 1 ? 's' : ''})
          </Btn>
        )}
        {openTb && (
          <Link to="/admin/desempates">
            <Btn>⚖️ Desempate en curso →</Btn>
          </Link>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_1.2fr]">
        <Card>
          <p className="mb-4 text-xs font-bold tracking-widest text-white/45 uppercase">Clasificación</p>
          <Bars r={r} phase={phase} />
          {phase === 1 && (
            <div className="mt-6 border-t border-white/5 pt-4">
              <p className="mb-2 text-xs font-bold tracking-widest text-white/45 uppercase">Finalistas (ajuste manual)</p>
              <div className="flex flex-wrap gap-2">
                {r.standings.map((s) => (
                  <button
                    key={s.nominee.id}
                    onClick={async () => {
                      await updateNominee(s.nominee.id, { in_phase2: !s.nominee.in_phase2 });
                      await reload();
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${s.nominee.in_phase2 ? 'bg-green-500/25 text-green-200' : 'bg-white/5 text-white/45 hover:bg-white/10'}`}
                  >
                    {s.nominee.in_phase2 ? '✓ ' : '+ '}
                    {s.nominee.short_label || s.nominee.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>
        <Card>
          <p className="mb-4 text-xs font-bold tracking-widest text-white/45 uppercase">Votos de cada uno (como en el Excel)</p>
          <Matrix r={r} phase={phase} hideNames={hideNames} />
        </Card>
      </div>
    </motion.div>
  );
}

export default function Results() {
  const { data } = useAdmin();
  const d = data!;
  const defaultPhase: 1 | 2 = d.ballots.some((b) => b.phase === 2) || d.edition.phase === 'fase2' || d.edition.phase === 'finalizada' ? 2 : 1;
  const [phase, setPhase] = useState<1 | 2>(defaultPhase);
  const [selected, setSelected] = useState<string | null>(null);
  const [hideNames, setHideNames] = useState(false);
  const [exporting, setExporting] = useState(false);
  const results = useMemo(() => computeResults(d, phase), [d, phase]);
  const current = results.find((r) => r.category.id === selected);
  const nBallots = d.ballots.filter((b) => b.phase === phase).length;

  return (
    <div>
      <PageTitle
        title="Resultados"
        subtitle="Se actualizan solos cada vez que alguien vota. Ojo al compartir pantalla: los votos son secretos hasta la gala."
        actions={
          <>
            <Toggle checked={hideNames} onChange={setHideNames} label="Ocultar nombres" />
            <Btn
              onClick={async () => {
                setExporting(true);
                const { exportExcel } = await import('../../lib/excel');
                await exportExcel(d).finally(() => setExporting(false));
              }}
              disabled={exporting}
            >
              {exporting ? 'Generando…' : '⬇ Descargar Excel'}
            </Btn>
          </>
        }
      />

      <div className="mb-6 inline-flex rounded-2xl bg-white/5 p-1">
        {([1, 2] as const).map((p) => (
          <button
            key={p}
            onClick={() => setPhase(p)}
            className={`relative rounded-xl px-5 py-2 text-sm font-bold transition ${phase === p ? 'text-white' : 'text-white/50 hover:text-white'}`}
          >
            {phase === p && <motion.span layoutId="phase-pill" className="absolute inset-0 rounded-xl bg-brand shadow-lg shadow-brand/30" />}
            <span className="relative">{p === 1 ? 'Fase 1' : 'Fase final'}</span>
          </button>
        ))}
      </div>

      {nBallots === 0 ? (
        <Empty icon="🗳️" title="Aún no hay votos en esta fase" text="En cuanto alguien vote aparecerán aquí, sin recargar." />
      ) : (
        <AnimatePresence mode="wait">
          {current ? (
            <Detail key={current.category.id} r={current} phase={phase} hideNames={hideNames} onBack={() => setSelected(null)} />
          ) : (
            <motion.div key="grid" className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {results.map((r, i) => (
                <motion.button
                  key={r.category.id}
                  onClick={() => setSelected(r.category.id)}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className="group rounded-3xl border border-white/[0.07] bg-white/[0.04] p-5 text-left transition hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.06]"
                >
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <h3 className="font-extrabold tracking-wide uppercase">{r.category.name}</h3>
                    {r.tie && !(r.tiebreak?.status === 'cerrado') && <span className="shrink-0 rounded-full bg-gold/20 px-2 py-0.5 text-[11px] font-bold text-gold">⚖️ Empate</span>}
                    {phase === 2 && r.winners.length === 1 && <span className="shrink-0 text-lg">👑</span>}
                  </div>
                  <Bars r={r} phase={phase} compact />
                  <p className="mt-3 text-xs text-white/35 group-hover:text-white/60">Ver detalle y votos →</p>
                </motion.button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
