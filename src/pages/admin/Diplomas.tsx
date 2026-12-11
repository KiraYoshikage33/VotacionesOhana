import { useEffect, useMemo, useRef, useState } from 'react';
import Modal from '../../components/Modal';
import { computeResults } from '../../lib/admin';
import { editionNumber, galaYear, logoNumeral, ordinal, roman, seasonLabel } from '../../lib/edition-meta';
import { cleanSignature, diplomaAssets, diplomaSvg, svgToJpeg, svgUrl, type DiplomaAssets, type DiplomaStyle } from '../../lib/gala/diploma';
import { useAdmin } from './Admin';
import { Btn, Card, Empty, PageTitle, Toggle } from './ui';

const SIGN_KEY = 'ohana:firma';

function defaultBody(ord: string, name: string) {
  return `Te entregamos este diploma de certificación por tu dedicación y esfuerzo durante este año en cualquiera de los ámbitos, y es por eso que con este reconocimiento te damos las gracias por asistir a esta ${ord} edición de los ${name} y hacerlos posibles tanto con tu votación como con tu aportación a los nominados en las diferentes categorías. Esperamos que permanezcas en el grupo por muchos años más y que esto te sirva como una motivación personal para que sigas aportando momentos y repartiendo carisma y dando lo mejor de ti el año que viene.\nMuchas gracias y enhorabuena.`;
}

function today(iso?: string | null) {
  const d = iso ? new Date(`${iso}T12:00:00`) : new Date();
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Recuadro para firmar con el ratón o el dedo. */
function SignaturePad({ onSave, onClose }: { onSave: (png: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);
  useEffect(() => {
    const c = ref.current!;
    c.width = 900;
    c.height = 360;
    const g = c.getContext('2d')!;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.lineWidth = 6;
    g.strokeStyle = '#111111';
  }, []);
  const pos = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 900, ((e.clientY - r.top) / r.height) * 360] as const;
  };
  return (
    <div>
      <canvas
        ref={ref}
        className="aspect-[5/2] w-full touch-none rounded-2xl bg-white"
        onPointerDown={(e) => {
          drawing.current = true;
          ref.current!.setPointerCapture(e.pointerId);
          const g = ref.current!.getContext('2d')!;
          g.beginPath();
          g.moveTo(...pos(e));
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const g = ref.current!.getContext('2d')!;
          g.lineTo(...pos(e));
          g.stroke();
          setEmpty(false);
        }}
        onPointerUp={() => (drawing.current = false)}
      />
      <div className="mt-4 flex justify-between gap-2">
        <Btn
          variant="ghost"
          onClick={() => {
            ref.current!.getContext('2d')!.clearRect(0, 0, 900, 360);
            setEmpty(true);
          }}
        >
          Borrar
        </Btn>
        <div className="flex gap-2">
          <Btn variant="ghost" onClick={onClose}>
            Cancelar
          </Btn>
          <Btn variant="brand" disabled={empty} onClick={() => onSave(ref.current!.toDataURL('image/png'))}>
            Usar esta firma
          </Btn>
        </div>
      </div>
    </div>
  );
}

export default function Diplomas() {
  const { data, toast } = useAdmin();
  const [names, setNames] = useState<Record<string, string>>({});
  const [skip, setSkip] = useState<Record<string, boolean>>({});
  const [date, setDate] = useState<string | null>(null);
  const [body, setBody] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(() => localStorage.getItem(SIGN_KEY));
  const [assets, setAssets] = useState<DiplomaAssets | null>(null);
  const [sel, setSel] = useState(0);
  const [pad, setPad] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    diplomaAssets().then(setAssets, (e) => toast((e as Error).message, 'error'));
  }, [toast]);

  const winners = useMemo(() => {
    const m = new Map<string, string>();
    if (data) for (const r of computeResults(data, 2)) m.set(r.category.id, r.winners.map((w) => w.label).join(' y '));
    return m;
  }, [data]);

  if (!data) return null;
  const ed = data.edition;
  const n = editionNumber(ed.slug);
  const ord = ordinal(n);
  const cats = data.categories.filter((c) => c.in_phase2);
  const list = cats.map((c) => ({ c, name: names[c.id] ?? winners.get(c.id) ?? '', on: !skip[c.id] }));
  const style: DiplomaStyle = {
    brand: ed.theme_color,
    year: String(galaYear(ed.slug) ?? ''),
    numeral: logoNumeral(ed.slug),
    sealNumeral: n ? roman(n) : 'I',
    sealText: `PREMIOS OHANA · ${ord.toUpperCase()} EDICIÓN · ${seasonLabel(ed.slug)} · `,
    body: body ?? defaultBody(ord, ed.name),
    date: date ?? today(ed.gala_date),
    signature,
  };
  const current = list[Math.min(sel, list.length - 1)];
  const preview = assets && current ? svgUrl(diplomaSvg(current.c.name, current.name, style, assets)) : null;
  const ready = list.filter((x) => x.on);
  const missing = ready.filter((x) => !x.name.trim());
  const fileName = (i: number, cat: string) => `${i + 1}. ${cat.toUpperCase().replace(/[<>:"/\\|?*]/g, '')}.jpg`;

  const saveSignature = (png: string | null) => {
    setSignature(png);
    if (png) localStorage.setItem(SIGN_KEY, png);
    else localStorage.removeItem(SIGN_KEY);
  };

  const downloadAll = async () => {
    if (!assets) return;
    setBusy('zip');
    try {
      const { zipSync } = await import('fflate');
      const files: Record<string, Uint8Array> = {};
      const folder = `Diplomas OHANA ${style.year}`;
      for (const [i, x] of ready.entries()) {
        setBusy(`${i + 1}/${ready.length}`);
        const jpg = await svgToJpeg(diplomaSvg(x.c.name, x.name, style, assets));
        files[`${folder}/${fileName(i, x.c.name)}`] = new Uint8Array(await jpg.arrayBuffer());
      }
      download(new Blob([zipSync(files, { level: 0 }) as BlobPart], { type: 'application/zip' }), `${folder}.zip`);
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const print = () => {
    if (!assets) return;
    const w = window.open('', '_blank');
    if (!w) return toast('El navegador ha bloqueado la ventana: permite las ventanas emergentes.', 'error');
    const pages = ready.map((x) => `<img src="${svgUrl(diplomaSvg(x.c.name, x.name, style, assets))}">`).join('');
    w.document.write(
      `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Diplomas ${ed.name}</title><style>@page{size:A4 landscape;margin:0}html,body{margin:0;background:#888}img{display:block;width:297mm;height:210mm;object-fit:contain;background:#fff;page-break-after:always;margin:0 auto}@media screen{img{width:min(96vw,1200px);height:auto;margin:16px auto;box-shadow:0 6px 30px #0006}}</style></head><body>${pages}<script>Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))).then(()=>setTimeout(()=>print(),300))</script></body></html>`,
    );
    w.document.close();
  };

  return (
    <div>
      <PageTitle
        title="Diplomas"
        subtitle="Uno por categoría con el ganador ya puesto. Revisa los nombres, añade tu firma y descárgalos en JPG o imprímelos directamente."
        actions={
          <>
            <Btn variant="soft" onClick={print} disabled={!assets || !ready.length || !!busy}>
              🖨️ Imprimir o PDF
            </Btn>
            <Btn variant="brand" onClick={downloadAll} disabled={!assets || !ready.length || !!busy}>
              {busy ? `Preparando ${busy === 'zip' ? '' : busy}…` : `⬇ Descargar ${ready.length} en JPG`}
            </Btn>
          </>
        }
      />

      {!cats.length ? (
        <Empty icon="📜" title="Todavía no hay categorías" />
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
          <div className="space-y-5">
            <Card className="!p-3 sm:!p-4">
              {preview ? (
                <img src={preview} alt={`Diploma de ${current.c.name}`} className="w-full rounded-xl shadow-2xl shadow-black/40" />
              ) : (
                <div className="grid aspect-[1.414] place-items-center text-white/40">Preparando…</div>
              )}
              <div className="mt-3 flex items-center justify-between gap-2 px-1">
                <Btn variant="ghost" onClick={() => setSel((s) => (s - 1 + list.length) % list.length)}>
                  ← Anterior
                </Btn>
                <span className="text-sm text-white/50">
                  {sel + 1} / {list.length}
                </span>
                <Btn variant="ghost" onClick={() => setSel((s) => (s + 1) % list.length)}>
                  Siguiente →
                </Btn>
              </div>
              {current && assets && (
                <div className="mt-2 text-center">
                  <button
                    className="text-xs text-white/50 underline-offset-2 hover:text-white hover:underline"
                    onClick={async () => download(await svgToJpeg(diplomaSvg(current.c.name, current.name, style, assets)), fileName(sel, current.c.name))}
                  >
                    Descargar solo este
                  </button>
                </div>
              )}
            </Card>

            <Card delay={0.05}>
              <h2 className="text-lg font-bold">Texto, fecha y firma</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-[180px_1fr]">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold tracking-widest text-white/45 uppercase">Fecha</span>
                  <input value={style.date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 outline-none focus:border-white/40" />
                </label>
                <div>
                  <span className="mb-1.5 block text-xs font-bold tracking-widest text-white/45 uppercase">Firma</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {signature && <img src={signature} alt="Firma" className="h-11 rounded-lg bg-white px-2" />}
                    <Btn variant="soft" onClick={() => setPad(true)}>
                      ✍️ Firmar aquí
                    </Btn>
                    <label className="inline-flex cursor-pointer items-center rounded-xl bg-white/[0.07] px-4 py-2.5 text-sm font-semibold transition hover:bg-white/[0.12]">
                      📷 Subir foto de la firma
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) saveSignature(await cleanSignature(f));
                        }}
                      />
                    </label>
                    {signature && (
                      <Btn variant="ghost" onClick={() => saveSignature(null)}>
                        Quitar
                      </Btn>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-white/40">Con una foto de la firma en papel blanco vale: se le quita el fondo sola. Se queda guardada en este navegador.</p>
                </div>
              </div>
              <label className="mt-4 block">
                <span className="mb-1.5 flex items-center justify-between text-xs font-bold tracking-widest text-white/45 uppercase">
                  Texto
                  {body !== null && (
                    <button className="tracking-normal normal-case hover:text-white" onClick={() => setBody(null)}>
                      Volver al original
                    </button>
                  )}
                </span>
                <textarea value={style.body} onChange={(e) => setBody(e.target.value)} rows={6} className="w-full resize-y rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm leading-relaxed outline-none focus:border-white/40" />
              </label>
            </Card>
          </div>

          <Card delay={0.05} className="h-fit">
            <h2 className="text-lg font-bold">Ganadores</h2>
            <p className="mt-1 text-sm text-white/50">Salen solos de los resultados de la fase final. Puedes cambiar el nombre que aparece en el diploma.</p>
            {missing.length > 0 && <p className="mt-3 rounded-xl bg-gold/10 p-3 text-sm text-gold">⚠️ {missing.length} sin nombre todavía.</p>}
            <ul className="mt-4 space-y-2">
              {list.map((x, i) => (
                <li key={x.c.id} className={`rounded-2xl p-3 transition ${i === sel ? 'bg-white/[0.09] ring-1 ring-white/20' : 'bg-white/[0.03]'}`} onClick={() => setSel(i)}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-bold tracking-wider uppercase ${x.on ? 'text-white/60' : 'text-white/25 line-through'}`}>
                      {i + 1}. {x.c.name}
                    </span>
                    <Toggle checked={x.on} onChange={(v) => setSkip((s) => ({ ...s, [x.c.id]: !v }))} />
                  </div>
                  <input
                    value={x.name}
                    placeholder="Nombre del ganador"
                    onChange={(e) => setNames((s) => ({ ...s, [x.c.id]: e.target.value }))}
                    onFocus={() => setSel(i)}
                    className="mt-2 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-white/40"
                  />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      <Modal open={pad} onClose={() => setPad(false)} className="bg-[#1a1520]">
        <h2 className="pr-8 text-xl font-extrabold">Firma</h2>
        <p className="mt-1 mb-4 text-sm text-white/55">Firma con el ratón o con el dedo en el recuadro.</p>
        <SignaturePad
          onClose={() => setPad(false)}
          onSave={(png) => {
            saveSignature(png);
            setPad(false);
          }}
        />
      </Modal>
    </div>
  );
}
