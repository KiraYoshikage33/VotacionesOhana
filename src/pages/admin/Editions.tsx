import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { createEdition, deleteEdition, setCurrentEdition, updateEdition } from '../../lib/admin';
import { applyTheme, THEME_PRESETS } from '../../lib/theme';
import type { Edition } from '../../lib/types';
import { useAdmin } from './Admin';
import { Btn, Card, ConfirmBtn, PageTitle, Toggle } from './ui';

function toLocalInput(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
}

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {THEME_PRESETS.map((p) => (
          <button
            key={p.color}
            onClick={() => onChange(p.color)}
            title={p.name}
            className={`h-10 w-10 rounded-full ring-offset-2 ring-offset-[#1a1520] transition hover:scale-110 ${value.toLowerCase() === p.color ? 'ring-2 ring-white' : ''}`}
            style={{ background: p.color }}
          />
        ))}
        <label className="relative grid h-10 w-10 cursor-pointer place-items-center overflow-hidden rounded-full bg-white/10 text-lg" title="Otro color">
          🎨
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
      </div>
      <p className="mt-2 font-mono text-xs text-white/45">{value}</p>
    </div>
  );
}

function EditCurrent({ e }: { e: Edition }) {
  const { reload, reloadEditions, toast } = useAdmin();
  const [form, setForm] = useState({
    name: e.name,
    theme_color: e.theme_color,
    opens_at: toLocalInput(e.opens_at),
    gala_date: e.gala_date ?? '',
    trailer_url: e.trailer_url ?? '',
  });
  useEffect(() => applyTheme(form.theme_color), [form.theme_color]);
  useEffect(() => () => applyTheme(e.theme_color), [e.theme_color]);

  const save = async () => {
    await updateEdition(e.id, {
      name: form.name,
      theme_color: form.theme_color,
      opens_at: form.opens_at ? new Date(form.opens_at).toISOString() : null,
      gala_date: form.gala_date || null,
      trailer_url: form.trailer_url || null,
    });
    toast('Edición guardada');
    await Promise.all([reload(), reloadEditions()]);
  };

  return (
    <Card>
      <div className="mb-5 flex items-center justify-between">
        <p className="text-xs font-bold tracking-widest text-white/45 uppercase">Ajustes de {e.name}</p>
        {e.is_current ? (
          <span className="rounded-full bg-green-500/20 px-3 py-1 text-xs font-bold text-green-300">Edición actual</span>
        ) : (
          <ConfirmBtn
            title="¿Hacer esta la edición actual?"
            text="La web pública pasará a mostrar esta edición (su color, sus categorías y su estado)."
            onConfirm={async () => {
              await setCurrentEdition(e.id);
              toast('Ahora es la edición actual');
              await Promise.all([reload(), reloadEditions()]);
            }}
          >
            Hacer actual
          </ConfirmBtn>
        )}
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm text-white/60">Nombre</span>
          <input className="input" value={form.name} onChange={(x) => setForm({ ...form, name: x.target.value })} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-white/60">Tráiler (enlace de YouTube)</span>
          <input className="input" value={form.trailer_url} placeholder="https://youtu.be/…" onChange={(x) => setForm({ ...form, trailer_url: x.target.value })} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-white/60">Apertura de la votación (cuenta atrás en la web)</span>
          <input type="datetime-local" className="input [color-scheme:dark]" value={form.opens_at} onChange={(x) => setForm({ ...form, opens_at: x.target.value })} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-white/60">Fecha de la gala</span>
          <input type="date" className="input [color-scheme:dark]" value={form.gala_date} onChange={(x) => setForm({ ...form, gala_date: x.target.value })} />
        </label>
        <div className="md:col-span-2">
          <span className="mb-2 block text-sm text-white/60">Color de la edición (toda la web cambia a este color; mira cómo cambia el panel)</span>
          <ColorPicker value={form.theme_color} onChange={(c) => setForm({ ...form, theme_color: c })} />
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        {!e.is_current && (
          <ConfirmBtn
            variant="danger"
            title={`¿Borrar ${e.name}?`}
            text="Se borra todo: categorías, nominados, votantes y votos. No se puede deshacer."
            confirmLabel="Borrar edición"
            onConfirm={async () => {
              await deleteEdition(e.id);
              await reloadEditions();
            }}
          >
            Borrar edición
          </ConfirmBtn>
        )}
        <Btn variant="brand" onClick={save}>
          Guardar cambios
        </Btn>
      </div>
    </Card>
  );
}

function NewEdition() {
  const { editions, setEditionId, reloadEditions, toast } = useAdmin();
  // Propone el año siguiente a la edición más reciente (2025-26 -> 2026/27)
  const lastYear = Math.max(0, ...editions.map((e) => Number(e.slug.match(/^(\d{4})/)?.[1] ?? 0)));
  const year = lastYear ? lastYear + 1 : new Date().getFullYear();
  const [name, setName] = useState(`Premios Ohana ${year}/${String(year + 1).slice(2)}`);
  const [color, setColor] = useState('#1d3fa8');
  const [copyFrom, setCopyFrom] = useState(editions[0]?.id ?? '');
  const [copyNominees, setCopyNominees] = useState(false);
  const [copyVoters, setCopyVoters] = useState(true);
  const [busy, setBusy] = useState(false);
  const { hash, key } = useLocation();
  useEffect(() => {
    if (hash === '#nueva') document.getElementById('nueva')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash, key]);
  const slug = name.match(/(\d{4})\D+(\d{2,4})/)?.slice(1, 3).join('-') ?? name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  const create = async () => {
    setBusy(true);
    try {
      const e = await createEdition({ name, slug, theme_color: color }, copyFrom ? { editionId: copyFrom, nominees: copyNominees, voters: copyVoters } : undefined);
      toast('Edición creada');
      await reloadEditions();
      setEditionId(e.id);
    } catch (err) {
      toast((err as Error).message.includes('duplicate') ? 'Ya existe una edición con ese año' : (err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <p id="nueva" className="mb-5 scroll-mt-6 text-xs font-bold tracking-widest text-white/45 uppercase">Nueva edición</p>
      <div className="space-y-4">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        <div>
          <span className="mb-2 block text-sm text-white/60">Color del año</span>
          <ColorPicker value={color} onChange={setColor} />
        </div>
        {editions.length > 0 && (
          <div className="space-y-3 rounded-2xl bg-white/[0.03] p-4">
            <label className="block">
              <span className="mb-1 block text-sm text-white/60">Copiar categorías de</span>
              <select value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)} className="input">
                <option value="" className="bg-[#1a1520]">
                  No copiar nada (empezar de cero)
                </option>
                {editions.map((e) => (
                  <option key={e.id} value={e.id} className="bg-[#1a1520]">
                    {e.name}
                  </option>
                ))}
              </select>
            </label>
            {copyFrom && (
              <div className="flex flex-col gap-2">
                <Toggle checked={copyNominees} onChange={setCopyNominees} label="Copiar también los nominados" />
                <Toggle checked={copyVoters} onChange={setCopyVoters} label="Copiar los votantes (con códigos nuevos)" />
              </div>
            )}
          </div>
        )}
        <Btn variant="brand" className="w-full" onClick={create} disabled={busy || !name.trim()}>
          {busy ? 'Creando…' : '+ Crear edición'}
        </Btn>
        <p className="text-xs text-white/40">Se crea con la votación cerrada. Cuando la tengas lista, márcala como «actual» para que la vea todo el mundo.</p>
      </div>
    </Card>
  );
}

export default function Editions() {
  const { data } = useAdmin();
  return (
    <div>
      <PageTitle title="Ediciones y color" subtitle="Cada año es una edición con su propio color, categorías, votantes y votos. Las anteriores se quedan guardadas." />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        {data ? <EditCurrent key={data.edition.id} e={data.edition} /> : <div />}
        <NewEdition />
      </div>
    </div>
  );
}
