import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { closeTiebreak, computeResults, createTiebreak, deleteTiebreak, PUSH_TEMPLATES, sendPush } from '../../lib/admin';
import { mediaUrl } from '../../lib/media';
import type { Tiebreak } from '../../lib/types';
import { useAdmin } from './Admin';
import { Btn, Card, ConfirmBtn, Empty, PageTitle, timeAgo } from './ui';

function TiebreakCard({ t }: { t: Tiebreak }) {
  const { data, reload, toast } = useAdmin();
  const d = data!;
  const cat = d.categories.find((c) => c.id === t.category_id);
  const noms = d.nominees.filter((n) => t.nominee_ids.includes(n.id));
  const votes = d.tiebreakVotes.filter((v) => v.tiebreak_id === t.id);
  const count = (id: string) => votes.filter((v) => v.nominee_ids.includes(id)).length;
  const max = Math.max(1, ...noms.map((n) => count(n.id)));
  const [force, setForce] = useState<string[]>([]);
  const [stillTied, setStillTied] = useState(false);
  const open = t.status === 'abierto';
  const missing = d.voters.filter((v) => !votes.some((x) => x.voter_id === v.id));

  const close = async (forced?: string[]) => {
    const r = await closeTiebreak(t.id, forced);
    if (!r.ok) {
      setStillTied(true);
      toast('Sigue habiendo empate: elige tú quién pasa', 'error');
      return;
    }
    toast(t.phase === 1 ? 'Desempate cerrado: los ganadores pasan a la final' : 'Desempate cerrado: ya hay ganador');
    await reload();
  };

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-widest text-white/40 uppercase">
            {t.phase === 1 ? `Plaza${t.slots > 1 ? 's' : ''} para la final` : 'Ganador'} · {t.slots} de {noms.length}
          </p>
          <h3 className="text-xl font-extrabold uppercase">{cat?.name}</h3>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${open ? 'bg-gold/20 text-gold' : 'bg-green-500/20 text-green-300'}`}>
          {open ? `Abierto · ${votes.length}/${d.voters.length} votos` : `Cerrado ${t.closed_at ? timeAgo(t.closed_at) : ''}`}
        </span>
      </div>

      <div className="mt-5 space-y-3">
        {noms.map((n) => {
          const thumb = n.thumb_url ?? (n.media_type === 'image' ? n.media_url : null);
          const winner = t.winner_ids?.includes(n.id);
          return (
            <div key={n.id} className="flex items-center gap-3">
              {thumb ? <img src={mediaUrl(thumb)} alt="" className="h-10 w-10 rounded-lg object-cover" /> : <span className="grid h-10 w-10 place-items-center rounded-lg bg-white/10">Aa</span>}
              <div className="flex-1">
                <div className="flex justify-between text-sm font-semibold">
                  <span>
                    {winner && '✅ '}
                    {n.label}
                  </span>
                  <span className="tabular-nums">{count(n.id)}</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/5">
                  <motion.div className="h-full rounded-full bg-brand-400" initial={{ width: 0 }} animate={{ width: `${(count(n.id) / max) * 100}%` }} />
                </div>
              </div>
              {open && stillTied && (
                <button
                  onClick={() => setForce((f) => (f.includes(n.id) ? f.filter((x) => x !== n.id) : f.length < t.slots ? [...f, n.id] : f))}
                  className={`rounded-lg px-2 py-1 text-xs font-bold ${force.includes(n.id) ? 'bg-brand text-white' : 'bg-white/5 text-white/50'}`}
                >
                  {force.includes(n.id) ? '✓ Pasa' : 'Elegir'}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {open && missing.length > 0 && <p className="mt-4 text-xs text-white/40">Faltan por votar: {missing.map((v) => v.name).join(', ')}</p>}

      {open && (
        <div className="mt-5 flex flex-wrap gap-2 border-t border-white/5 pt-4">
          {stillTied ? (
            <Btn variant="brand" disabled={force.length !== t.slots} onClick={() => close(force)}>
              Decidir yo ({force.length}/{t.slots})
            </Btn>
          ) : (
            <ConfirmBtn variant="brand" title="¿Cerrar el desempate?" text="Ganan los más votados. Si siguen empatados podrás decidir tú." onConfirm={() => close()}>
              Cerrar y aplicar
            </ConfirmBtn>
          )}
          <ConfirmBtn variant="ghost" title="¿Borrar este desempate?" text="Se pierden sus votos." onConfirm={() => deleteTiebreak(t.id).then(reload)}>
            Borrar
          </ConfirmBtn>
        </div>
      )}
    </Card>
  );
}

export default function Tiebreaks() {
  const { data, reload, toast } = useAdmin();
  const d = data!;
  const open = d.tiebreaks.filter((t) => t.status === 'abierto');
  const closed = d.tiebreaks.filter((t) => t.status === 'cerrado');

  // Empates detectados que aún no tienen desempate
  const pending = useMemo(() => {
    const out: { phase: 1 | 2; r: ReturnType<typeof computeResults>[number] }[] = [];
    for (const phase of [1, 2] as const) {
      if (!d.ballots.some((b) => b.phase === phase)) continue;
      for (const r of computeResults(d, phase)) {
        if (r.tie && !r.tiebreak) out.push({ phase, r });
      }
    }
    return out;
  }, [d]);

  return (
    <div>
      <PageTitle
        title="Desempates"
        subtitle="Cuando hay empate en el corte (fase 1) o en el primer puesto (final), la gente vota aquí en lugar de por WhatsApp: entran en /desempate con su código."
        actions={
          open.length > 0 && (
            <ConfirmBtn
              title="¿Avisar a todos de que hay desempates?"
              text="Se enviará una notificación a todos los móviles suscritos."
              onConfirm={async () => {
                try {
                  const r = await sendPush(PUSH_TEMPLATES[2]);
                  toast(`Aviso enviado a ${r.sent}`);
                } catch (e) {
                  toast((e as Error).message, 'error');
                }
              }}
            >
              🔔 Avisar a todos
            </ConfirmBtn>
          )
        }
      />

      {pending.length > 0 && (
        <Card className="mb-6">
          <p className="mb-3 font-bold">⚖️ Empates detectados sin desempate</p>
          <div className="space-y-2">
            {pending.map(({ phase, r }) => (
              <div key={`${phase}-${r.category.id}`} className="flex flex-wrap items-center gap-3 rounded-xl bg-white/5 px-3 py-2 text-sm">
                <span className="font-semibold">{r.category.name}</span>
                <span className="text-white/50">
                  {phase === 1 ? 'Fase 1' : 'Final'} · {r.tie!.nominees.map((n) => n.short_label || n.label).join(', ')} por {r.tie!.slots} plaza{r.tie!.slots > 1 ? 's' : ''}
                </span>
                <Btn
                  variant="brand"
                  className="ml-auto px-3 py-1.5 text-xs"
                  onClick={async () => {
                    await createTiebreak({ edition_id: d.edition.id, category_id: r.category.id, phase, nominee_ids: r.tie!.nominees.map((n) => n.id), slots: r.tie!.slots });
                    toast('Desempate abierto');
                    await reload();
                  }}
                >
                  Abrir desempate
                </Btn>
              </div>
            ))}
          </div>
        </Card>
      )}

      {d.tiebreaks.length === 0 ? (
        <Empty icon="⚖️" title="No hay desempates" text="Al cerrar la fase 1 se crean solos si hace falta. También puedes abrirlos desde Resultados." />
      ) : (
        <div className="space-y-8">
          {open.length > 0 && (
            <div className="grid gap-4 lg:grid-cols-2">
              {open.map((t) => (
                <TiebreakCard key={t.id} t={t} />
              ))}
            </div>
          )}
          {closed.length > 0 && (
            <div>
              <p className="mb-3 text-xs font-bold tracking-widest text-white/40 uppercase">Cerrados</p>
              <div className="grid gap-4 lg:grid-cols-2">
                {closed.map((t) => (
                  <TiebreakCard key={t.id} t={t} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
