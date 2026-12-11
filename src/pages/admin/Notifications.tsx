import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { pushLog, PUSH_TEMPLATES, sendPush } from '../../lib/admin';
import { getPushState, subscribePush } from '../../lib/push';
import { useAdmin } from './Admin';
import { Btn, Card, ConfirmBtn, PageTitle, Stat, timeAgo } from './ui';

const LINKS = [
  { url: '/', label: 'Inicio' },
  { url: '/votar', label: 'Votar' },
  { url: '/desempate', label: 'Desempates' },
  { url: '/juego', label: 'Juego' },
];

export default function Notifications() {
  const { data, toast } = useAdmin();
  const d = data!;
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [url, setUrl] = useState('/');
  const [log, setLog] = useState<Awaited<ReturnType<typeof pushLog>>>([]);
  const [mine, setMine] = useState<string>('');

  useEffect(() => {
    pushLog().then(setLog).catch(() => {});
    getPushState().then(setMine);
  }, []);

  const send = async () => {
    try {
      const r = await sendPush({ title, body, url, tag: 'manual' });
      toast(`Enviado a ${r.sent} de ${r.total} dispositivos${r.removed ? ` (${r.removed} ya no existían)` : ''}`);
      setLog(await pushLog());
    } catch (e) {
      const m = (e as Error).message;
      toast(m === 'vapid_not_configured' ? 'Faltan las claves de notificaciones en Cloudflare' : `Error: ${m}`, 'error');
    }
  };

  return (
    <div>
      <PageTitle title="Notificaciones" subtitle="Manda un aviso a todos los que tienen la app o han activado los avisos en la web. Llega como una notificación del móvil." />

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <p className="mb-3 text-xs font-bold tracking-widest text-white/45 uppercase">Plantillas rápidas</p>
          <div className="flex flex-wrap gap-2">
            {PUSH_TEMPLATES.map((t) => (
              <Btn
                key={t.label}
                className="text-xs"
                onClick={() => {
                  setTitle(t.title);
                  setBody(t.body);
                  setUrl(t.url);
                }}
              >
                {t.label}
              </Btn>
            ))}
          </div>

          <div className="mt-6 space-y-3">
            <input className="input" placeholder="Título" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
            <textarea className="input resize-y" rows={3} placeholder="Mensaje" value={body} maxLength={400} onChange={(e) => setBody(e.target.value)} />
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-white/45">Al tocarla abre:</span>
              {LINKS.map((l) => (
                <button
                  key={l.url}
                  onClick={() => setUrl(l.url)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${url === l.url ? 'bg-brand text-white' : 'bg-white/5 text-white/55 hover:text-white'}`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          {/* Vista previa */}
          <motion.div layout className="mt-6 flex gap-3 rounded-2xl bg-white/90 p-3 text-ink shadow-xl">
            <img src="/icons/icon-192.png" alt="" className="h-10 w-10 rounded-xl" />
            <div className="min-w-0">
              <p className="text-[11px] text-ink/50">Premios Ohana · ahora</p>
              <p className="truncate text-sm font-bold">{title || 'Título del aviso'}</p>
              <p className="line-clamp-2 text-sm text-ink/70">{body || 'Texto del aviso'}</p>
            </div>
          </motion.div>

          <div className="mt-6 flex justify-end">
            <ConfirmBtn
              variant="brand"
              disabled={!title.trim()}
              title={`¿Enviar a ${d.subscribers} dispositivo${d.subscribers === 1 ? '' : 's'}?`}
              text="Les llegará al momento. No se puede deshacer."
              confirmLabel="Enviar ahora"
              onConfirm={send}
            >
              🔔 Enviar aviso
            </ConfirmBtn>
          </div>
        </Card>

        <div className="space-y-6">
          <Card>
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Suscritos" value={d.subscribers} hint="móviles y navegadores" accent />
              <Stat label="Enviados" value={log.length} hint="últimos avisos" />
            </div>
            {mine !== 'subscribed' && mine !== 'unsupported' && (
              <Btn
                className="mt-4 w-full"
                onClick={async () => {
                  try {
                    setMine(await subscribePush());
                    toast('Avisos activados en este dispositivo');
                  } catch {
                    toast('No se pudieron activar aquí', 'error');
                  }
                }}
              >
                Activar avisos en este dispositivo (para probar)
              </Btn>
            )}
            <p className="mt-4 text-xs leading-relaxed text-white/40">
              En Android y ordenador funcionan desde el navegador. En iPhone solo llegan si han instalado la app («Añadir a pantalla de inicio») y la han activado dentro.
            </p>
          </Card>
          <Card>
            <p className="mb-3 text-xs font-bold tracking-widest text-white/45 uppercase">Historial</p>
            {log.length === 0 ? (
              <p className="text-sm text-white/40">Todavía no se ha enviado ningún aviso.</p>
            ) : (
              <ul className="space-y-3">
                {log.map((l) => (
                  <li key={l.id} className="text-sm">
                    <p className="font-semibold">{l.title}</p>
                    <p className="text-xs text-white/45">
                      {timeAgo(l.created_at)} · {l.sent} entregados{l.failed ? ` · ${l.failed} fallidos` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
