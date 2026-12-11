import { useState } from 'react';
import { rules } from '../../content/rules';
import { Panel } from './VoteShell';

export default function RulesStep({ editionName, onAccept, readOnly = false }: { editionName: string; onAccept?: () => void; readOnly?: boolean }) {
  const [accepted, setAccepted] = useState(false);
  return (
    <Panel className="!p-0">
      <div className="p-6 pb-2 text-center sm:p-10 sm:pb-4">
        <p className="eyebrow">{editionName}</p>
        <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">Explicación y normas</h1>
        {!readOnly && <p className="mt-1 text-sm font-semibold text-gold">Obligatorio leer antes de votar</p>}
      </div>
      <div className="space-y-6 px-6 pb-6 sm:px-10">
        {rules.map((r) => (
          <section key={r.title} className="rounded-2xl bg-black/15 p-5">
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
              <span aria-hidden="true">{r.icon}</span> {r.title}
            </h2>
            <div className="space-y-3 leading-relaxed text-white/85">
              {r.paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
              {r.list && (
                <ul className="space-y-3">
                  {r.list.map((li, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-white/60" />
                      <span>{li}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        ))}
        <section className="rounded-2xl bg-black/15 p-5">
          <h2 className="mb-3 text-lg font-bold">🏅 Puntos por posición</h2>
          <div className="grid grid-cols-4 gap-2 text-center">
            {[4, 3, 2, 1].map((pts, i) => (
              <div key={pts} className="rounded-xl bg-white/10 py-3">
                <div className="mx-auto grid h-8 w-8 place-items-center rounded-full bg-rank font-bold text-ink">{i + 1}</div>
                <p className="mt-2 text-sm font-semibold">{pts} pts</p>
              </div>
            ))}
          </div>
        </section>
      </div>
      {!readOnly && (
        <div className="sticky bottom-0 rounded-b-[2rem] border-t border-white/10 bg-brand-900/85 p-5 backdrop-blur-xl sm:px-10">
          <label className="flex cursor-pointer items-center gap-3 select-none">
            <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="peer sr-only" />
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 border-white/70 transition peer-checked:border-white peer-checked:bg-white peer-checked:text-brand peer-focus-visible:ring-2 peer-focus-visible:ring-white">
              {accepted && '✓'}
            </span>
            <span className="font-semibold">He leído todo y acepto</span>
          </label>
          <button onClick={onAccept} disabled={!accepted} className="btn-primary mt-4 w-full py-4 text-lg">
            Adelante
          </button>
        </div>
      )}
    </Panel>
  );
}
