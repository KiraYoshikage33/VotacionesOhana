import { AnimatePresence, motion, Reorder, useDragControls } from 'motion/react';
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  createCategory,
  createNominees,
  deleteCategory,
  deleteNominee,
  reorder,
  updateCategory,
  updateNominee,
  uploadMedia,
} from '../../lib/admin';
import { CARD_STYLE } from '../../lib/colors';
import { mediaUrl } from '../../lib/media';
import type { Category, CategoryColor, Nominee } from '../../lib/types';
import { compressImage, detectType, labelFromFilename, uid, videoThumbnail } from '../../lib/upload';
import { useLightbox } from '../../components/Lightbox';
import { useAdmin } from './Admin';
import { Btn, ConfirmBtn, Empty, PageTitle, Toggle } from './ui';

const COLORS: CategoryColor[] = ['lila', 'verde', 'dorado', 'gris'];

function useDebounced<T>(fn: (v: T) => void, ms = 700) {
  const t = useRef<number | undefined>(undefined);
  return (v: T) => {
    clearTimeout(t.current);
    t.current = window.setTimeout(() => fn(v), ms);
  };
}

/** Campo de texto que se guarda solo al dejar de escribir. */
function InlineInput({ value, onSave, className = '', placeholder }: { value: string; onSave: (v: string) => Promise<void>; className?: string; placeholder?: string }) {
  const [v, setV] = useState(value);
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');
  useEffect(() => setV(value), [value]);
  const save = async (next: string) => {
    if (next.trim() === value || !next.trim()) return;
    setState('saving');
    await onSave(next.trim());
    setState('saved');
    setTimeout(() => setState('idle'), 1200);
  };
  const debounced = useDebounced(save, 900);
  return (
    <div className="relative">
      <input
        value={v}
        placeholder={placeholder}
        onChange={(e) => {
          setV(e.target.value);
          debounced(e.target.value);
        }}
        onBlur={() => save(v)}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        className={`w-full rounded-lg border border-transparent bg-transparent px-2 py-1 transition outline-none hover:border-white/10 focus:border-white/30 focus:bg-white/5 ${className}`}
      />
      {state !== 'idle' && <span className="absolute top-1/2 right-2 -translate-y-1/2 text-xs text-white/40">{state === 'saving' ? '…' : '✓'}</span>}
    </div>
  );
}

// ------------------------------------------------------------------ subida de archivos
interface UploadJob {
  id: string;
  name: string;
  status: 'pending' | 'uploading' | 'done' | 'error';
  error?: string;
}

function NomineeAdder({ category, count }: { category: Category; count: number }) {
  const { data, reload, toast } = useAdmin();
  const [jobs, setJobs] = useState<UploadJob[]>([]);
  const [over, setOver] = useState(false);
  const [text, setText] = useState('');
  const [showText, setShowText] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const editionSlug = data!.edition.slug;

  const handleFiles = async (files: File[]) => {
    const valid = files.filter((f) => detectType(f));
    if (valid.length < files.length) toast(`${files.length - valid.length} archivo(s) no son foto, vídeo ni audio`, 'error');
    if (!valid.length) return;
    const newJobs = valid.map((f) => ({ id: uid(), name: f.name, status: 'pending' as const }));
    setJobs((j) => [...j, ...newJobs]);

    let pos = count;
    // de 3 en 3 para ir rápido sin saturar
    const queue = valid.map((f, i) => ({ f, job: newJobs[i], position: pos++ }));
    const worker = async () => {
      for (;;) {
        const item = queue.shift();
        if (!item) return;
        const { f, job, position } = item;
        setJobs((js) => js.map((j) => (j.id === job.id ? { ...j, status: 'uploading' } : j)));
        try {
          const type = detectType(f)!;
          const base = `${editionSlug}/${category.id}/${uid()}`;
          let media_url: string;
          let thumb_url: string | null = null;
          if (type === 'image') {
            const { blob, ext } = await compressImage(f);
            media_url = await uploadMedia(blob, `${base}.${ext}`);
          } else {
            const ext = f.name.split('.').pop()?.toLowerCase() || (type === 'video' ? 'mp4' : 'mp3');
            media_url = await uploadMedia(f, `${base}.${ext}`);
            if (type === 'video') {
              const t = await videoThumbnail(f);
              if (t) thumb_url = await uploadMedia(t, `${base}-thumb.webp`, 'image/webp');
            }
          }
          const label = labelFromFilename(f.name);
          await createNominees([{ category_id: category.id, label, short_label: label.slice(0, 14), media_type: type, media_url, thumb_url, position }]);
          setJobs((js) => js.map((j) => (j.id === job.id ? { ...j, status: 'done' } : j)));
        } catch (e) {
          setJobs((js) => js.map((j) => (j.id === job.id ? { ...j, status: 'error', error: (e as Error).message } : j)));
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    await reload();
    setTimeout(() => setJobs((js) => js.filter((j) => j.status !== 'done')), 2500);
  };

  const addText = async () => {
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) return;
    await createNominees(lines.map((label, i) => ({ category_id: category.id, label, short_label: label.slice(0, 14), media_type: 'none', position: count + i })));
    setText('');
    setShowText(false);
    toast(`${lines.length} nominado${lines.length > 1 ? 's' : ''} añadido${lines.length > 1 ? 's' : ''}`);
    await reload();
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    handleFiles(Array.from(e.dataTransfer.files));
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition ${over ? 'scale-[1.01] border-brand-300 bg-brand/20' : 'border-white/15 hover:border-white/35 hover:bg-white/[0.03]'}`}
      >
        <p className="text-3xl">📥</p>
        <p className="mt-1 font-semibold">Arrastra aquí fotos, vídeos o audios (varios a la vez)</p>
        <p className="text-xs text-white/45">o haz clic para elegirlos · cada archivo se convierte en un nominado con su nombre</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*,video/*,audio/*"
          className="hidden"
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            handleFiles(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
      </div>

      {jobs.length > 0 && (
        <ul className="space-y-1.5">
          {jobs.map((j) => (
            <li key={j.id} className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-1.5 text-xs">
              <span>{j.status === 'done' ? '✅' : j.status === 'error' ? '❌' : j.status === 'uploading' ? '⏫' : '⏳'}</span>
              <span className="flex-1 truncate">{j.name}</span>
              {j.error && <span className="text-red-300">{j.error}</span>}
            </li>
          ))}
        </ul>
      )}

      {showText ? (
        <div className="rounded-2xl bg-white/[0.04] p-3">
          <textarea
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            placeholder={'Un nominado por línea, por ejemplo:\nPelotazo Adonay\nDibujo Ángel DyD\nHugofriki dedo al bus'}
            className="input resize-y text-sm"
          />
          <div className="mt-2 flex justify-end gap-2">
            <Btn variant="ghost" onClick={() => setShowText(false)}>
              Cancelar
            </Btn>
            <Btn variant="brand" onClick={addText} disabled={!text.trim()}>
              Añadir {text.split('\n').filter((l) => l.trim()).length || ''}
            </Btn>
          </div>
        </div>
      ) : (
        <Btn onClick={() => setShowText(true)} className="w-full">
          ✍️ Añadir nominados de texto (pega una lista)
        </Btn>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ nominado
function NomineeRow({ n, category }: { n: Nominee; category: Category }) {
  const { data, reload, toast } = useAdmin();
  const open = useLightbox();
  const controls = useDragControls();
  const replaceRef = useRef<HTMLInputElement>(null);
  const thumb = n.thumb_url ?? (n.media_type === 'image' ? n.media_url : null);
  const showFinalist = category.in_phase1 && category.in_phase2;

  const preview = () => {
    if (!n.media_url) return;
    if (n.media_type === 'image') open({ type: 'image', src: n.media_url });
    if (n.media_type === 'video') open({ type: 'video', src: n.media_url, poster: n.thumb_url });
    if (n.media_type === 'audio') open({ type: 'audio', src: n.media_url, title: n.label });
  };

  const replace = async (f: File) => {
    const type = detectType(f);
    if (!type) return;
    try {
      const base = `${data!.edition.slug}/${category.id}/${uid()}`;
      let media_url: string;
      let thumb_url: string | null = null;
      if (type === 'image') {
        const { blob, ext } = await compressImage(f);
        media_url = await uploadMedia(blob, `${base}.${ext}`);
      } else {
        media_url = await uploadMedia(f, `${base}.${f.name.split('.').pop()}`);
        if (type === 'video') {
          const t = await videoThumbnail(f);
          if (t) thumb_url = await uploadMedia(t, `${base}-thumb.webp`, 'image/webp');
        }
      }
      await updateNominee(n.id, { media_type: type, media_url, thumb_url });
      toast('Archivo cambiado');
      await reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  return (
    <Reorder.Item value={n} dragListener={false} dragControls={controls} className="flex items-center gap-2 rounded-xl bg-white/[0.04] p-2 sm:gap-3">
      <button onPointerDown={(e) => controls.start(e)} className="cursor-grab touch-none px-1 text-white/30 hover:text-white active:cursor-grabbing" aria-label="Arrastrar para ordenar">
        ⋮⋮
      </button>
      <button onClick={preview} className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-lg ${CARD_STYLE[category.color].bg}`} title="Ver">
        {thumb ? (
          <img src={mediaUrl(thumb)} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="grid h-full w-full place-items-center text-lg">{n.media_type === 'audio' ? '🎧' : n.media_type === 'video' ? '🎬' : 'Aa'}</span>
        )}
        {n.media_type === 'video' && <span className="absolute inset-0 grid place-items-center bg-black/30 text-xs">▶</span>}
      </button>
      <div className="min-w-0 flex-1">
        <InlineInput value={n.label} onSave={(label) => updateNominee(n.id, { label }).then(reload)} className="font-semibold" />
        <InlineInput
          value={n.short_label ?? ''}
          placeholder="Nombre corto (para la tabla)"
          onSave={(short_label) => updateNominee(n.id, { short_label }).then(reload)}
          className="text-xs text-white/50"
        />
      </div>
      {showFinalist && (
        <button
          onClick={() => updateNominee(n.id, { in_phase2: !n.in_phase2 }).then(reload)}
          className={`hidden rounded-full px-2.5 py-1 text-[11px] font-bold transition sm:block ${n.in_phase2 ? 'bg-green-500/20 text-green-300' : 'bg-white/5 text-white/35 hover:text-white/70'}`}
          title="¿Pasa a la fase final?"
        >
          {n.in_phase2 ? '✓ Finalista' : 'Finalista'}
        </button>
      )}
      <button onClick={() => replaceRef.current?.click()} className="rounded-lg p-2 text-white/40 transition hover:bg-white/5 hover:text-white" title="Cambiar foto/vídeo/audio">
        🔁
      </button>
      <input ref={replaceRef} type="file" accept="image/*,video/*,audio/*" className="hidden" onChange={(e) => e.target.files?.[0] && replace(e.target.files[0])} />
      <ConfirmBtn variant="ghost" className="px-2" title={`¿Borrar «${n.label}»?`} text="Si ya tiene votos, también se borrarán esos votos." onConfirm={() => deleteNominee(n.id).then(reload)}>
        🗑
      </ConfirmBtn>
    </Reorder.Item>
  );
}

// ------------------------------------------------------------------ categoría
function CategoryCard({ c, index, expanded, onToggle }: { c: Category; index: number; expanded: boolean; onToggle: () => void }) {
  const { data, reload, toast } = useAdmin();
  const controls = useDragControls();
  const noms = data!.nominees.filter((n) => n.category_id === c.id);
  const [order, setOrder] = useState(noms);
  useEffect(() => setOrder(noms), [data]); // eslint-disable-line react-hooks/exhaustive-deps
  const saveOrder = useDebounced((list: Nominee[]) => reorder('nominees', list.map((n) => n.id)).then(reload), 600);
  const onlyF2 = !c.in_phase1;
  const tooMany = c.in_phase1 && noms.length > 8;

  return (
    <Reorder.Item value={c} dragListener={false} dragControls={controls} className="overflow-hidden rounded-3xl border border-white/[0.07] bg-white/[0.04] backdrop-blur-xl">
      <div className="flex items-center gap-3 p-4">
        <button onPointerDown={(e) => controls.start(e)} className="cursor-grab touch-none text-white/30 hover:text-white active:cursor-grabbing" aria-label="Arrastrar para ordenar">
          ⋮⋮
        </button>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-black" style={{ background: CARD_STYLE[c.color].swatch }}>
          {index + 1}
        </span>
        <button onClick={onToggle} className="min-w-0 flex-1 text-left">
          <p className="truncate font-extrabold tracking-wide uppercase">{c.name}</p>
          <p className="text-xs text-white/45">
            {noms.length} nominado{noms.length === 1 ? '' : 's'} · {onlyF2 ? 'solo fase final' : c.in_phase2 ? 'fase 1 + final' : 'solo fase 1'}
            {tooMany && <span className="text-gold"> · más de 8</span>}
            {noms.length > 0 && noms.length < 4 && <span className="text-gold"> · menos de 4</span>}
          </p>
        </button>
        <div className="hidden -space-x-2 md:flex">
          {noms.slice(0, 6).map((n) => {
            const t = n.thumb_url ?? (n.media_type === 'image' ? n.media_url : null);
            return t ? <img key={n.id} src={mediaUrl(t)} alt="" className="h-8 w-8 rounded-full object-cover ring-2 ring-[#1a1520]" /> : null;
          })}
        </div>
        <button onClick={onToggle} className="rounded-lg p-2 text-white/50 hover:bg-white/5 hover:text-white" aria-label={expanded ? 'Cerrar' : 'Abrir'}>
          <motion.span animate={{ rotate: expanded ? 180 : 0 }} className="block">
            ▾
          </motion.span>
        </button>
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
            <div className="grid gap-6 border-t border-white/5 p-4 sm:p-6 xl:grid-cols-[320px_1fr]">
              {/* Ajustes */}
              <div className="space-y-4">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold tracking-widest text-white/45 uppercase">Nombre</span>
                  <InlineInput value={c.name} onSave={(name) => updateCategory(c.id, { name }).then(reload)} className="!bg-white/5 text-lg font-bold" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold tracking-widest text-white/45 uppercase">Descripción (opcional)</span>
                  <InlineInput
                    value={c.description ?? ''}
                    placeholder="Se muestra debajo del título al votar"
                    onSave={(description) => updateCategory(c.id, { description }).then(reload)}
                    className="!bg-white/5 text-sm"
                  />
                </label>
                <div>
                  <span className="mb-2 block text-xs font-bold tracking-widest text-white/45 uppercase">Color de las tarjetas</span>
                  <div className="flex gap-2">
                    {COLORS.map((col) => (
                      <button
                        key={col}
                        onClick={() => updateCategory(c.id, { color: col }).then(reload)}
                        title={CARD_STYLE[col].label}
                        className={`h-9 w-9 rounded-full ring-offset-2 ring-offset-[#1a1520] transition hover:scale-110 ${c.color === col ? 'ring-2 ring-white' : ''}`}
                        style={{ background: CARD_STYLE[col].swatch }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <span className="mb-2 block text-xs font-bold tracking-widest text-white/45 uppercase">Fases</span>
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-white/5 p-1 text-xs font-semibold">
                    {[
                      { label: 'Las dos', p1: true, p2: true },
                      { label: 'Solo final', p1: false, p2: true },
                      { label: 'Solo fase 1', p1: true, p2: false },
                    ].map((o) => (
                      <button
                        key={o.label}
                        onClick={() => updateCategory(c.id, { in_phase1: o.p1, in_phase2: o.p2 }).then(reload)}
                        className={`rounded-lg px-2 py-2 transition ${c.in_phase1 === o.p1 && c.in_phase2 === o.p2 ? 'bg-brand text-white' : 'text-white/55 hover:text-white'}`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-white/40">«Solo final»: para categorías con pocos nominados; van directas a la fase final.</p>
                </div>
                <ConfirmBtn
                  variant="danger"
                  className="w-full"
                  title={`¿Borrar la categoría «${c.name}»?`}
                  text="Se borrarán también sus nominados y los votos de esta categoría. No se puede deshacer."
                  confirmLabel="Borrar categoría"
                  onConfirm={async () => {
                    await deleteCategory(c.id);
                    toast('Categoría borrada');
                    await reload();
                  }}
                >
                  🗑 Borrar categoría
                </ConfirmBtn>
              </div>

              {/* Nominados */}
              <div className="space-y-4">
                <NomineeAdder category={c} count={noms.length} />
                {order.length > 0 && (
                  <Reorder.Group
                    axis="y"
                    values={order}
                    onReorder={(l) => {
                      setOrder(l);
                      saveOrder(l);
                    }}
                    className="space-y-2"
                  >
                    {order.map((n) => (
                      <NomineeRow key={n.id} n={n} category={c} />
                    ))}
                  </Reorder.Group>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Reorder.Item>
  );
}

export default function Categories() {
  const { data, reload, toast } = useAdmin();
  const d = data!;
  const [order, setOrder] = useState(d.categories);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [onlyF2, setOnlyF2] = useState(false);
  useEffect(() => setOrder(d.categories), [d.categories]);
  const saveOrder = useDebounced((list: Category[]) => reorder('categories', list.map((c) => c.id)).then(reload), 600);
  const voting = d.edition.phase === 'fase1' || d.edition.phase === 'fase2';

  const add = async () => {
    const names = name
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!names.length) return;
    let last: Category | null = null;
    for (const [i, n] of names.entries()) last = await createCategory(d.edition.id, n, d.categories.length + i, onlyF2);
    setName('');
    toast(names.length > 1 ? `${names.length} categorías creadas` : 'Categoría creada');
    await reload();
    if (last) setExpanded(last.id);
  };

  return (
    <div>
      <PageTitle
        title="Categorías y nominados"
        subtitle="Crea categorías, arrastra los archivos de los nominados y ordénalos arrastrando. Todo se guarda solo."
      />
      {voting && (
        <div className="mb-6 rounded-2xl bg-gold/10 p-4 text-sm text-gold ring-1 ring-gold/25">
          ⚠️ La votación está abierta: los cambios se ven al momento. Evita borrar o cambiar nominados mientras la gente vota.
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-3xl border border-white/[0.07] bg-white/[0.04] p-4">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          placeholder="Nueva categoría (p. ej. «Momento del año»). Puedes poner varias separadas por comas"
          className="input min-w-[240px] flex-1"
        />
        <Toggle checked={onlyF2} onChange={setOnlyF2} label="Solo fase final" />
        <Btn variant="brand" onClick={add} disabled={!name.trim()}>
          + Crear
        </Btn>
      </div>

      {order.length === 0 ? (
        <Empty icon="🗂️" title="Esta edición no tiene categorías" text="Escribe arriba el nombre de la primera. También puedes copiar las del año pasado desde «Ediciones y color»." />
      ) : (
        <Reorder.Group
          axis="y"
          values={order}
          onReorder={(l) => {
            setOrder(l);
            saveOrder(l);
          }}
          className="space-y-3"
        >
          {order.map((c, i) => (
            <CategoryCard key={c.id} c={c} index={i} expanded={expanded === c.id} onToggle={() => setExpanded((e) => (e === c.id ? null : c.id))} />
          ))}
        </Reorder.Group>
      )}
    </div>
  );
}
