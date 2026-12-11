import { motion } from 'motion/react';
import BrandLogo from '../../components/BrandLogo';
import { useState, type FormEvent } from 'react';
import { ERROR_TEXT, isDemo, login } from '../../lib/api';
import type { LoginResult } from '../../lib/types';
import { Panel } from './VoteShell';

/** Formatea mientras se escribe: "abcd1234" -> "ABCD-1234" */
function format(v: string) {
  const clean = v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return clean.length > 4 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean;
}

export default function CodeStep({ onSuccess, title = 'Introduce tu código personal' }: { onSuccess: (code: string, r: LoginResult) => void; title?: string }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!code) return;
    setBusy(true);
    setError(null);
    try {
      const r = await login(code);
      if (!r.ok) {
        setError(ERROR_TEXT[r.error ?? 'invalid_code']);
        setShake((s) => s + 1);
      } else {
        onSuccess(code, r);
      }
    } catch {
      setError(ERROR_TEXT.network);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel className="text-center">
      <BrandLogo className="mx-auto mb-4 w-40" />
      <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
      <p className="mt-2 text-white/70">Es el código que te ha dado la organización. Es solo tuyo: no se lo pases a nadie.</p>
      <form onSubmit={submit} className="mt-8">
        <motion.input
          key={shake}
          animate={shake ? { x: [0, -12, 12, -8, 8, 0] } : {}}
          transition={{ duration: 0.4 }}
          value={code}
          onChange={(e) => setCode(format(e.target.value))}
          placeholder="XXXX-XXXX"
          autoComplete="one-time-code"
          autoCapitalize="characters"
          spellCheck={false}
          inputMode="text"
          aria-label="Código personal"
          className="w-full max-w-xs rounded-2xl border-2 border-white bg-charcoal px-4 py-4 text-center font-mono text-3xl tracking-[0.18em] text-white placeholder-white/25 shadow-inner outline-none focus:ring-4 focus:ring-white/25"
        />
        {error && <p className="mt-4 text-sm font-semibold text-red-200">{error}</p>}
        {isDemo && <p className="mt-4 text-xs text-white/50">Modo demostración: vale cualquier código de 6 caracteres o más.</p>}
        <button type="submit" disabled={busy || code.length < 6} className="btn-primary mt-8 w-full max-w-xs py-4 text-xl">
          {busy ? 'Comprobando…' : 'Siguiente'}
        </button>
      </form>
    </Panel>
  );
}
