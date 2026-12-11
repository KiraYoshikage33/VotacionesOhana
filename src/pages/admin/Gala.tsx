import { useMemo, useState } from 'react';
import { canWriteFolder, defaultEndMessage, downloadZip, planDeck, preview, saveToFolder, type Progress } from '../../lib/gala/deck';
import { useAdmin } from './Admin';
import { Btn, Card, Empty, PageTitle, Toggle } from './ui';

const mb = (b: number) => `${(b / 1048576).toFixed(b > 104857600 ? 0 : 1)} MB`;

export default function Gala() {
  const { data, toast } = useAdmin();
  const [reveal, setReveal] = useState(false);
  const [endTitle, setEndTitle] = useState('Fin de la gala');
  const [endMessage, setEndMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | 'preview' | 'folder' | 'zip'>(null);
  const [progress, setProgress] = useState<Progress | null>(null);

  const message = endMessage ?? (data ? defaultEndMessage(data) : '');
  const plan = useMemo(() => (data ? planDeck(data, { reveal, endTitle, endMessage: message }) : null), [data, reveal, endTitle, message]);
  if (!data || !plan) return null;

  const cats = plan.data.cats;
  const finals = cats.reduce((s, c) => s + c.fin.length, 0);
  const outs = cats.reduce((s, c) => s + c.out.length, 0);

  const run = async (kind: 'preview' | 'folder' | 'zip') => {
    setBusy(kind);
    setProgress(null);
    try {
      if (kind === 'preview') await preview(plan);
      else if (kind === 'folder') {
        await saveToFolder(plan, setProgress);
        toast('Presentación guardada. Ábrela con «Presentación.html».');
      } else {
        await downloadZip(plan, setProgress);
        toast('ZIP descargado. Descomprímelo en el pendrive.');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast((e as Error).message, 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <PageTitle
        title="Presentación de la gala"
        subtitle="Se monta sola con los finalistas de cada categoría y sus fotos, vídeos y audios. Sale un archivo que funciona en cualquier ordenador, sin internet ni programas: lo guardas en el pendrive y listo."
      />

      {!cats.length ? (
        <Empty icon="🎬" title="Todavía no hay categorías" text="Crea las categorías y sus nominados y aquí aparecerá la presentación." />
      ) : (
        <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
          <div className="space-y-5">
            <Card>
              <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
                <div>
                  <p className="text-3xl font-extrabold">{cats.length + 2}</p>
                  <p className="text-xs text-white/50">diapositivas (portada, {cats.length} categorías y cierre)</p>
                </div>
                <div>
                  <p className="text-3xl font-extrabold">{finals}</p>
                  <p className="text-xs text-white/50">finalistas</p>
                </div>
                <div>
                  <p className="text-3xl font-extrabold">{outs}</p>
                  <p className="text-xs text-white/50">fuera de la final (botón aparte)</p>
                </div>
                <div>
                  <p className="text-3xl font-extrabold">{plan.assets.length}</p>
                  <p className="text-xs text-white/50">fotos, vídeos y audios</p>
                </div>
              </div>
              {plan.warnings.length > 0 && (
                <ul className="mt-5 space-y-1.5 rounded-2xl bg-gold/10 p-4 text-sm text-gold">
                  {plan.warnings.map((w) => (
                    <li key={w}>⚠️ {w}</li>
                  ))}
                </ul>
              )}
            </Card>

            <Card delay={0.05}>
              <h2 className="text-lg font-bold">Orden de la gala</h2>
              <ol className="mt-4 grid gap-2 sm:grid-cols-2">
                {cats.map((c, i) => (
                  <li key={c.name + i} className="flex items-center gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5 text-sm">
                    <span className="w-6 text-right font-black text-white/35 tabular-nums">{i + 1}</span>
                    <span className="flex-1 truncate font-semibold">{c.name}</span>
                    <span className="text-xs text-white/45">
                      {c.fin.length} final{c.out.length ? ` · ${c.out.length} fuera` : ''}
                    </span>
                    {reveal && <span title={c.fin.some((n) => n.w) ? 'Tiene ganador' : 'Sin ganador'}>{c.fin.some((n) => n.w) ? '👑' : '·'}</span>}
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-xs text-white/40">El orden es el de «Categorías y nominados»: si lo cambias allí, cambia aquí.</p>
            </Card>

            <Card delay={0.1}>
              <h2 className="text-lg font-bold">Diapositiva final</h2>
              <label className="mt-4 block">
                <span className="mb-1.5 block text-xs font-bold tracking-widest text-white/45 uppercase">Título</span>
                <input value={endTitle} onChange={(e) => setEndTitle(e.target.value)} className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 outline-none focus:border-white/40" />
              </label>
              <label className="mt-4 block">
                <span className="mb-1.5 block text-xs font-bold tracking-widest text-white/45 uppercase">Mensaje</span>
                <textarea value={message} onChange={(e) => setEndMessage(e.target.value)} rows={3} className="w-full resize-y rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 outline-none focus:border-white/40" />
              </label>
            </Card>
          </div>

          <div className="space-y-5">
            <Card delay={0.05}>
              <h2 className="text-lg font-bold">Ganadores</h2>
              <div className="mt-3">
                <Toggle checked={reveal} onChange={setReveal} label="Incluir ganadores para desvelarlos" />
              </div>
              <p className="mt-3 text-sm text-white/55">
                {reveal
                  ? 'En cada categoría aparece el botón «Desvelar ganador» (o la tecla G). Ojo: quien abra el archivo podría verlos, así que guárdalo solo cuando vayas a la gala.'
                  : 'Apagado: la presentación no lleva quién ha ganado, así nadie puede verlo antes de tiempo.'}
              </p>
            </Card>

            <Card delay={0.1}>
              <h2 className="text-lg font-bold">Generar</h2>
              <div className="mt-4 flex flex-col gap-2.5">
                <Btn variant="soft" onClick={() => run('preview')} disabled={!!busy}>
                  {busy === 'preview' ? 'Abriendo…' : '▶ Ver la presentación'}
                </Btn>
                <Btn variant="brand" onClick={() => run('folder')} disabled={!!busy || !canWriteFolder()} title={canWriteFolder() ? '' : 'Este navegador no lo permite: usa el ZIP o abre el panel en Chrome o Edge'}>
                  {busy === 'folder' ? 'Guardando…' : '💾 Guardar en el pendrive'}
                </Btn>
                <Btn variant="ghost" onClick={() => run('zip')} disabled={!!busy}>
                  {busy === 'zip' ? 'Preparando…' : '⬇ Descargar en ZIP'}
                </Btn>
              </div>
              {progress && busy && busy !== 'preview' && (
                <div className="mt-4">
                  <div className="h-2 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-white transition-all" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
                  </div>
                  <p className="mt-2 truncate text-xs text-white/50">
                    {progress.done} de {progress.total} archivos · {mb(progress.bytes)} {progress.file && `· ${progress.file.split('/').pop()}`}
                  </p>
                </div>
              )}
              <p className="mt-4 text-xs leading-relaxed text-white/45">
                «Guardar en el pendrive» te pide una carpeta (el pendrive, por ejemplo) y crea dentro «{plan.folder}» con la presentación y todos los archivos. En el otro ordenador
                solo hay que abrir <b>Presentación.html</b> con Chrome o Edge.
              </p>
            </Card>

            <Card delay={0.15}>
              <h2 className="text-lg font-bold">En la gala</h2>
              <ul className="mt-3 space-y-1.5 text-sm text-white/65">
                <li><b className="text-white">F</b> pantalla completa</li>
                <li><b className="text-white">→ / espacio / clicker</b> siguiente</li>
                <li><b className="text-white">1–4</b> o clic: abre el nominado en grande (foto, vídeo o audio)</li>
                <li><b className="text-white">E</b> los que se quedaron fuera de la final</li>
                {reveal && <li><b className="text-white">G</b> desvelar el ganador</li>}
                <li><b className="text-white">I</b> índice para saltar a una categoría</li>
                <li><b className="text-white">Esc</b> cerrar</li>
              </ul>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
