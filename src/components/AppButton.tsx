import { useEffect, useState } from 'react';
import BellIcon from './BellIcon';
import Modal from './Modal';
import { getPushState, isIOS, isStandalone, subscribePush, unsubscribePush, type PushState } from '../lib/push';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e as BeforeInstallPromptEvent;
});

/** Botón "campana": instalar la app y activar los avisos. */
export default function AppButton() {
  const [open, setOpen] = useState(false);
  const [push, setPush] = useState<PushState>('unsupported');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [canInstall, setCanInstall] = useState(!!deferredPrompt);
  const installed = isStandalone();

  useEffect(() => {
    getPushState().then(setPush);
    const onPrompt = () => setCanInstall(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const install = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    setCanInstall(false);
  };

  const togglePush = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const s = push === 'subscribed' ? await unsubscribePush() : await subscribePush();
      setPush(s);
      if (s === 'subscribed') setMsg('¡Hecho! Te avisaremos cuando se abran las votaciones, haya desempates o novedades.');
      if (s === 'denied') setMsg('Has bloqueado las notificaciones. Actívalas en los ajustes del navegador para este sitio.');
    } catch {
      setMsg('No se ha podido activar. Inténtalo de nuevo en un momento.');
    } finally {
      setBusy(false);
    }
  };

  const showDot = push === 'available' || (!installed && (canInstall || isIOS()));

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="group relative grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/20"
        aria-label="App y notificaciones"
      >
        <BellIcon filled={push === 'subscribed'} className="h-[22px] w-[22px] origin-top transition-transform group-hover:animate-[bell_0.8s_ease-in-out]" />
        {showDot && <span className="absolute top-2 right-2 h-2.5 w-2.5 animate-pulse rounded-full bg-gold ring-2 ring-brand" />}
      </button>

      <Modal open={open} onClose={() => setOpen(false)} labelledBy="app-title">
        <div className="text-center">
          <img src="/icons/icon-192.png" alt="" className="mx-auto mb-4 h-20 w-20 rounded-3xl shadow-lg" />
          <h2 id="app-title" className="text-2xl font-extrabold">
            Premios Ohana en tu móvil
          </h2>
          <p className="mt-2 text-white/70">Instala la web como una app y recibe un aviso cuando abran las votaciones, haya empates o salga el tráiler.</p>
        </div>

        <div className="mt-6 space-y-3">
          {/* Instalar */}
          <div className="rounded-2xl bg-white/5 p-4">
            <p className="flex items-center gap-2 font-bold">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="6" y="2" width="12" height="20" rx="2.5" />
                <path d="M12 7v7m-3-3 3 3 3-3" />
              </svg>
              Instalar la app
            </p>
            {installed ? (
              <p className="mt-1 text-sm text-white/70">Ya la tienes instalada. ¡Bien!</p>
            ) : canInstall ? (
              <button onClick={install} className="btn-primary mt-3 w-full">
                Instalar Premios Ohana
              </button>
            ) : isIOS() ? (
              <p className="mt-1 text-sm text-white/70">
                En iPhone: abre esta web en <b>Safari</b>, pulsa el botón <b>Compartir</b> (el cuadrado con la flecha) y elige{' '}
                <b>«Añadir a pantalla de inicio»</b>.
              </p>
            ) : (
              <p className="mt-1 text-sm text-white/70">
                En el menú del navegador (⋮) elige <b>«Instalar aplicación»</b> o <b>«Añadir a pantalla de inicio»</b>.
              </p>
            )}
          </div>

          {/* Notificaciones */}
          <div className="rounded-2xl bg-white/5 p-4">
            <p className="flex items-center gap-2 font-bold">
              <BellIcon /> Avisos
            </p>
            {push === 'ios-needs-install' ? (
              <p className="mt-1 text-sm text-white/70">En iPhone los avisos solo funcionan con la app instalada (paso de arriba). Ábrela desde el icono y vuelve aquí.</p>
            ) : push === 'unsupported' ? (
              <p className="mt-1 text-sm text-white/70">Este navegador no admite avisos. Prueba con Chrome, Edge, Firefox o Safari actualizado.</p>
            ) : push === 'denied' ? (
              <p className="mt-1 text-sm text-white/70">Los avisos están bloqueados. Actívalos en los ajustes del navegador para este sitio.</p>
            ) : (
              <button onClick={togglePush} disabled={busy} className={`mt-3 w-full ${push === 'subscribed' ? 'btn-ghost border border-white/20' : 'btn-primary'}`}>
                {busy ? 'Un momento…' : push === 'subscribed' ? 'Desactivar avisos' : 'Activar avisos'}
              </button>
            )}
            {msg && <p className="mt-3 text-sm text-rank">{msg}</p>}
          </div>
        </div>
      </Modal>
    </>
  );
}
