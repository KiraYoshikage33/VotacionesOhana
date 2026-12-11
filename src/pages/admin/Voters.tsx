import { motion } from 'motion/react';
import { useState } from 'react';
import { createVoters, deleteBallot, deleteVoter, newCode, updateVoter } from '../../lib/admin';
import { useAdmin } from './Admin';
import { Btn, ConfirmBtn, Empty, PageTitle, timeAgo } from './ui';

export default function Voters() {
  const { data, reload, toast } = useAdmin();
  const d = data!;
  const [names, setNames] = useState('');
  const [reveal, setReveal] = useState<Set<string>>(new Set());
  const site = location.origin;

  const invite = (name: string, code: string) =>
    `🏆 ¡Hola ${name}! Ya puedes votar en los ${d.edition.name}.\n\n👉 ${site}/votar\n🔑 Tu código personal: *${code}*\n\nEs solo tuyo, no se lo pases a nadie. ¡Suerte! 🗳️`;

  const copy = async (text: string, msg = 'Copiado') => {
    await navigator.clipboard.writeText(text);
    toast(msg);
  };

  const add = async () => {
    const list = names
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!list.length) return;
    await createVoters(d.edition.id, list, d.voters.length);
    setNames('');
    toast(`${list.length} votante${list.length > 1 ? 's' : ''} con su código`);
    await reload();
  };

  return (
    <div>
      <PageTitle
        title="Votantes y códigos"
        subtitle="Cada votante tiene un código personal para votar. Cópiale el mensaje de invitación y mándaselo por WhatsApp."
        actions={
          d.voters.length > 0 && (
            <Btn onClick={() => copy(d.voters.map((v) => `${v.name}: ${v.code}`).join('\n'), 'Lista de códigos copiada')}>📋 Copiar todos los códigos</Btn>
          )
        }
      />

      <div className="mb-6 flex flex-wrap items-start gap-3 rounded-3xl border border-white/[0.07] bg-white/[0.04] p-4">
        <textarea
          value={names}
          onChange={(e) => setNames(e.target.value)}
          rows={2}
          placeholder="Nombres de los votantes (uno por línea o separados por comas)"
          className="input min-w-[240px] flex-1 resize-y"
        />
        <Btn variant="brand" onClick={add} disabled={!names.trim()}>
          + Añadir y generar códigos
        </Btn>
      </div>

      {d.voters.length === 0 ? (
        <Empty icon="🔑" title="Sin votantes todavía" text="Añade arriba a la gente que vota. A cada uno se le genera un código seguro automáticamente." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {d.voters.map((v, i) => {
            const b1 = d.ballots.find((b) => b.voter_id === v.id && b.phase === 1);
            const b2 = d.ballots.find((b) => b.voter_id === v.id && b.phase === 2);
            const shown = reveal.has(v.id);
            return (
              <motion.div
                key={v.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.02 }}
                className="rounded-2xl border border-white/[0.07] bg-white/[0.04] p-4"
              >
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-lg font-black">{v.name.slice(0, 1)}</span>
                  <input
                    defaultValue={v.name}
                    onBlur={(e) => e.target.value.trim() && e.target.value !== v.name && updateVoter(v.id, { name: e.target.value.trim() }).then(reload)}
                    className="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-1 font-bold outline-none hover:bg-white/5 focus:bg-white/5"
                  />
                  <button
                    onClick={() => setReveal((s) => (s.has(v.id) ? (s.delete(v.id), new Set(s)) : new Set(s).add(v.id)))}
                    className="rounded-lg bg-black/30 px-3 py-1.5 font-mono text-sm tracking-widest"
                    title="Mostrar / ocultar código"
                  >
                    {shown ? v.code : '••••-••••'}
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className={`rounded-full px-2 py-0.5 font-bold ${b1 ? 'bg-green-500/20 text-green-300' : 'bg-white/5 text-white/35'}`}>
                    Fase 1 {b1 ? `✓ ${timeAgo(b1.created_at)}` : 'sin votar'}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 font-bold ${b2 ? 'bg-green-500/20 text-green-300' : 'bg-white/5 text-white/35'}`}>
                    Final {b2 ? `✓ ${timeAgo(b2.created_at)}` : 'sin votar'}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Btn className="px-3 py-1.5 text-xs" onClick={() => copy(invite(v.name, v.code), 'Invitación copiada: pégala en WhatsApp')}>
                    💬 Copiar invitación
                  </Btn>
                  <Btn className="px-3 py-1.5 text-xs" onClick={() => copy(v.code, 'Código copiado')}>
                    Copiar código
                  </Btn>
                  <ConfirmBtn
                    className="px-3 py-1.5 text-xs"
                    title={`¿Nuevo código para ${v.name}?`}
                    text="El código actual dejará de funcionar. Útil si se le ha filtrado a alguien."
                    onConfirm={async () => {
                      await updateVoter(v.id, { code: newCode() });
                      toast('Código nuevo generado');
                      await reload();
                    }}
                  >
                    ↻ Nuevo código
                  </ConfirmBtn>
                  {(b1 || b2) && (
                    <ConfirmBtn
                      variant="danger"
                      className="px-3 py-1.5 text-xs"
                      title={`¿Anular el voto de ${v.name}?`}
                      text="Se borra su papeleta de la fase y podrá volver a votar. Úsalo solo si se equivocó."
                      onConfirm={async () => {
                        const b = d.edition.phase === 'fase2' || d.edition.phase === 'finalizada' ? (b2 ?? b1) : (b1 ?? b2);
                        if (b) await deleteBallot(b.id);
                        toast('Voto anulado');
                        await reload();
                      }}
                    >
                      Anular voto
                    </ConfirmBtn>
                  )}
                  <ConfirmBtn
                    variant="ghost"
                    className="ml-auto px-2 py-1.5 text-xs"
                    title={`¿Quitar a ${v.name}?`}
                    text="Se borrarán también sus votos de esta edición."
                    onConfirm={async () => {
                      await deleteVoter(v.id);
                      await reload();
                    }}
                  >
                    🗑
                  </ConfirmBtn>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
