import type { Session } from '@supabase/supabase-js';
import BrandLogo from '../../components/BrandLogo';
import { AnimatePresence, motion } from 'motion/react';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import Spinner from '../../components/Spinner';
import { listEditions, loadEdition, type AdminData } from '../../lib/admin';
import { isConfigured, supabase } from '../../lib/supabase';
import { applyTheme } from '../../lib/theme';
import type { Edition } from '../../lib/types';
import Dashboard from './Dashboard';
import Results from './Results';
import Categories from './Categories';
import Voters from './Voters';
import Notifications from './Notifications';
import Editions from './Editions';
import Tiebreaks from './Tiebreaks';
import Gala from './Gala';
import Diplomas from './Diplomas';

// ------------------------------------------------------------------ contexto
interface Ctx {
  data: AdminData | null;
  editions: Edition[];
  editionId: string | null;
  setEditionId: (id: string) => void;
  reload: () => Promise<void>;
  reloadEditions: () => Promise<void>;
  toast: (msg: string, kind?: 'ok' | 'error') => void;
  live: boolean;
}
export const AdminCtx = createContext<Ctx>(null as unknown as Ctx);
export const useAdmin = () => useContext(AdminCtx);

// ------------------------------------------------------------------ login
function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setError('Correo o contraseña incorrectos.');
    setBusy(false);
  };

  const forgot = async () => {
    if (!email) return setError('Escribe tu correo y vuelve a pulsar.');
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/admin` });
    setError(error ? 'No se ha podido enviar el correo. Prueba en un rato.' : 'Te hemos enviado un correo para cambiar la contraseña.');
    setBusy(false);
  };

  return (
    <div className="grid min-h-dvh place-items-center bg-[#0f0b14] px-4">
      <div className="pointer-events-none fixed inset-0" aria-hidden="true">
        <div className="absolute top-[-20%] left-1/2 h-[60vmax] w-[60vmax] -translate-x-1/2 rounded-full bg-brand/40 blur-[140px]" />
      </div>
      <motion.form
        onSubmit={submit}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative w-full max-w-sm rounded-3xl border border-white/10 bg-white/5 p-8 shadow-2xl backdrop-blur-xl"
      >
        <BrandLogo className="mx-auto w-28" />
        <h1 className="mt-4 text-center text-2xl font-extrabold">Panel de la organización</h1>
        <p className="mt-1 text-center text-sm text-white/50">Solo para administradores</p>
        <div className="mt-8 space-y-3">
          <input className="input" type="email" placeholder="Correo" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
          <input
            className="input"
            type="password"
            placeholder="Contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        <button className="btn-primary mt-6 w-full" disabled={busy}>
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
        <button type="button" onClick={forgot} disabled={busy} className="mt-3 block w-full text-center text-sm text-white/50 hover:text-white">
          ¿Has olvidado la contraseña?
        </button>
        <Link to="/" className="mt-2 block text-center text-sm text-white/40 hover:text-white">
          ← Volver a la web
        </Link>
      </motion.form>
    </div>
  );
}

// Tras abrir el enlace de invitación o de recuperación: elegir contraseña
function SetPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setError('Mínimo 8 caracteres.');
    if (password !== repeat) return setError('Las contraseñas no coinciden.');
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError('No se ha podido guardar. Vuelve a abrir el enlace del correo.');
    history.replaceState(null, '', location.pathname);
    onDone();
  };

  return (
    <div className="grid min-h-dvh place-items-center bg-[#0f0b14] px-4">
      <form onSubmit={submit} className="relative w-full max-w-sm rounded-3xl border border-white/10 bg-white/5 p-8 shadow-2xl backdrop-blur-xl">
        <BrandLogo className="mx-auto w-28" />
        <h1 className="mt-4 text-center text-2xl font-extrabold">Elige tu contraseña</h1>
        <p className="mt-1 text-center text-sm text-white/50">La usarás para entrar al panel</p>
        <div className="mt-8 space-y-3">
          <input className="input" type="password" placeholder="Contraseña nueva" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
          <input className="input" type="password" placeholder="Repítela" value={repeat} onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" required />
        </div>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        <button className="btn-primary mt-6 w-full" disabled={busy}>
          {busy ? 'Guardando…' : 'Guardar y entrar'}
        </button>
      </form>
    </div>
  );
}

// ------------------------------------------------------------------ navegación
const NAV = [
  { to: '/admin', label: 'Resumen', icon: '📊', end: true },
  { to: '/admin/resultados', label: 'Resultados', icon: '🏆' },
  { to: '/admin/categorias', label: 'Categorías y nominados', icon: '🗂️' },
  { to: '/admin/votantes', label: 'Votantes y códigos', icon: '🔑' },
  { to: '/admin/desempates', label: 'Desempates', icon: '⚖️' },
  { to: '/admin/gala', label: 'Presentación de la gala', icon: '🎬' },
  { to: '/admin/diplomas', label: 'Diplomas', icon: '📜' },
  { to: '/admin/avisos', label: 'Notificaciones', icon: '🔔' },
  { to: '/admin/ediciones', label: 'Ediciones y color', icon: '🎨' },
];

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { editions, editionId, setEditionId, data, live } = useAdmin();
  const openTb = data?.tiebreaks.filter((t) => t.status === 'abierto').length ?? 0;
  return (
    <div className="flex h-full flex-col gap-6 p-5">
      <Link to="/" className="flex items-center gap-3" onClick={onNavigate}>
        <BrandLogo className="w-12 shrink-0" slug={data?.edition.slug ?? null} draw={false} />
        <div>
          <p className="text-sm font-extrabold tracking-[0.2em]">OHANA</p>
          <p className="text-[11px] text-white/45">Panel de la organización</p>
        </div>
      </Link>

      <label className="block">
        <span className="mb-1.5 block text-[11px] font-bold tracking-widest text-white/40 uppercase">Edición</span>
        <select
          value={editionId ?? ''}
          onChange={(e) => setEditionId(e.target.value)}
          className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-semibold outline-none focus:border-white/40"
        >
          {editions.map((e) => (
            <option key={e.id} value={e.id} className="bg-[#1a1520]">
              {e.name} {e.is_current ? '· actual' : ''}
            </option>
          ))}
        </select>
        <Link
          to="/admin/ediciones#nueva"
          onClick={onNavigate}
          className="mt-2 block rounded-xl border border-dashed border-white/15 px-3 py-2 text-center text-xs font-semibold text-white/60 transition hover:border-white/40 hover:text-white"
        >
          + Nueva edición
        </Link>
      </label>

      <nav className="flex flex-col gap-1">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                isActive ? 'bg-brand text-white shadow-lg shadow-brand/30' : 'text-white/65 hover:bg-white/5 hover:text-white'
              }`
            }
          >
            <span className="text-base">{n.icon}</span>
            <span className="flex-1">{n.label}</span>
            {n.to === '/admin/desempates' && openTb > 0 && <span className="rounded-full bg-gold px-2 text-xs font-black text-ink">{openTb}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto space-y-3">
        <p className="flex items-center gap-2 text-xs text-white/45">
          <span className={`h-2 w-2 rounded-full ${live ? 'animate-pulse bg-green-400' : 'bg-white/30'}`} />
          {live ? 'En directo: los votos aparecen solos' : 'Conectando…'}
        </p>
        <button onClick={() => supabase.auth.signOut()} className="w-full rounded-xl px-3 py-2 text-left text-sm text-white/45 transition hover:bg-white/5 hover:text-white">
          ↩ Cerrar sesión
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ panel
function Panel() {
  const [editions, setEditions] = useState<Edition[]>([]);
  const [editionId, setEditionIdState] = useState<string | null>(() => localStorage.getItem('ohana:admin-edition'));
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<{ id: number; msg: string; kind: 'ok' | 'error' }[]>([]);
  const [live, setLive] = useState(false);
  const [menu, setMenu] = useState(false);
  const location = useLocation();
  const timer = useRef<number | undefined>(undefined);

  const toast = useCallback((msg: string, kind: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const reloadEditions = useCallback(async () => {
    const list = await listEditions();
    setEditions(list);
    setEditionIdState((cur) => (cur && list.some((e) => e.id === cur) ? cur : (list.find((e) => e.is_current) ?? list[0])?.id ?? null));
  }, []);

  const reload = useCallback(async () => {
    if (!editionId) return;
    try {
      const d = await loadEdition(editionId);
      setData(d);
      applyTheme(d.edition.theme_color);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [editionId]);

  useEffect(() => {
    reloadEditions().catch((e) => setError(e.message));
  }, [reloadEditions]);

  useEffect(() => {
    setData(null);
    reload();
  }, [reload]);

  // Votos en directo
  useEffect(() => {
    if (!editionId) return;
    const refresh = () => {
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => reload(), 600);
    };
    const ch = supabase
      .channel(`admin-${editionId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ballots', filter: `edition_id=eq.${editionId}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tiebreak_votes' }, refresh)
      .subscribe((status) => setLive(status === 'SUBSCRIBED'));
    return () => {
      supabase.removeChannel(ch);
    };
  }, [editionId, reload]);

  useEffect(() => setMenu(false), [location.pathname]);

  const setEditionId = (id: string) => {
    localStorage.setItem('ohana:admin-edition', id);
    setEditionIdState(id);
  };

  return (
    <AdminCtx.Provider value={{ data, editions, editionId, setEditionId, reload, reloadEditions, toast, live }}>
      <div className="min-h-dvh bg-[#0f0b14] text-white">
        <div className="pointer-events-none fixed inset-0" aria-hidden="true">
          <div className="absolute -top-[30%] -right-[10%] h-[50vmax] w-[50vmax] rounded-full bg-brand/25 blur-[140px]" />
          <div className="absolute -bottom-[30%] -left-[10%] h-[40vmax] w-[40vmax] rounded-full bg-brand-800/30 blur-[120px]" />
        </div>

        {/* Barra lateral (escritorio) */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-white/5 bg-black/30 backdrop-blur-xl lg:block">
          <Sidebar />
        </aside>

        {/* Barra superior (móvil) */}
        <div className="sticky top-0 z-30 flex items-center justify-between border-b border-white/5 bg-[#0f0b14]/80 px-4 py-3 backdrop-blur-xl lg:hidden">
          <button onClick={() => setMenu(true)} className="rounded-xl bg-white/5 px-3 py-2 text-sm font-semibold">
            ☰ Menú
          </button>
          <p className="truncate text-sm font-bold">{data?.edition.name}</p>
        </div>
        <AnimatePresence>
          {menu && (
            <>
              <motion.div className="fixed inset-0 z-40 bg-black/60 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMenu(false)} />
              <motion.aside
                className="fixed inset-y-0 left-0 z-50 w-72 bg-[#16111c] lg:hidden"
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              >
                <Sidebar onNavigate={() => setMenu(false)} />
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        <main className="relative px-4 py-6 sm:px-8 lg:ml-72 lg:py-10">
          {error && <div className="mb-6 rounded-2xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-200">Error: {error}</div>}
          {editions.length === 0 && !error ? (
            <Editions />
          ) : !data ? (
            <div className="grid h-[60vh] place-items-center">
              <Spinner />
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              >
                <Routes location={location}>
                  <Route index element={<Dashboard />} />
                  <Route path="resultados" element={<Results />} />
                  <Route path="categorias" element={<Categories />} />
                  <Route path="votantes" element={<Voters />} />
                  <Route path="desempates" element={<Tiebreaks />} />
                  <Route path="gala" element={<Gala />} />
                  <Route path="diplomas" element={<Diplomas />} />
                  <Route path="avisos" element={<Notifications />} />
                  <Route path="ediciones" element={<Editions />} />
                </Routes>
              </motion.div>
            </AnimatePresence>
          )}
        </main>

        <div className="fixed right-4 bottom-4 z-[200] flex flex-col items-end gap-2">
          <AnimatePresence>
            {toasts.map((t) => (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 40 }}
                className={`max-w-sm rounded-2xl px-4 py-3 text-sm font-semibold shadow-2xl backdrop-blur-xl ${
                  t.kind === 'ok' ? 'bg-green-500/20 text-green-100 ring-1 ring-green-400/30' : 'bg-red-500/25 text-red-100 ring-1 ring-red-400/30'
                }`}
              >
                {t.kind === 'ok' ? '✓ ' : '⚠ '}
                {t.msg}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </AdminCtx.Provider>
  );
}

// ------------------------------------------------------------------ entrada
export default function Admin() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [needsPassword, setNeedsPassword] = useState(() => /type=(invite|recovery)/.test(location.hash));

  useEffect(() => {
    document.title = 'Panel · Premios Ohana';
    if (!isConfigured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((e, s) => {
      if (e === 'PASSWORD_RECOVERY') setNeedsPassword(true);
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return setIsAdmin(null);
    supabase.rpc('is_admin').then(({ data }) => setIsAdmin(data === true));
  }, [session]);

  if (!isConfigured) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#0f0b14] p-6 text-center">
        <div className="max-w-md">
          <h1 className="text-2xl font-extrabold">Falta conectar la base de datos</h1>
          <p className="mt-3 text-white/60">
            El panel necesita Supabase. Crea un archivo <code>.env.local</code> con <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code> (mira <code>.env.example</code>).
          </p>
          <Link to="/" className="btn-primary mt-6">
            Volver
          </Link>
        </div>
      </div>
    );
  }
  if (session === undefined) return <Spinner fullscreen />;
  if (!session) return <Login />;
  if (needsPassword) return <SetPassword onDone={() => setNeedsPassword(false)} />;
  if (isAdmin === null) return <Spinner fullscreen />;
  if (!isAdmin) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#0f0b14] p-6 text-center">
        <div>
          <h1 className="text-2xl font-extrabold">Esta cuenta no es de administrador</h1>
          <button onClick={() => supabase.auth.signOut()} className="btn-primary mt-6">
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }
  return <Panel />;
}
