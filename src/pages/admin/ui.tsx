import { motion } from 'motion/react';
import { useState, type ReactNode } from 'react';
import Modal from '../../components/Modal';

export function PageTitle({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-white/55">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.16, 1, 0.3, 1] }}
      className={`rounded-3xl border border-white/[0.07] bg-white/[0.04] p-5 shadow-xl shadow-black/20 backdrop-blur-xl sm:p-6 ${className}`}
    >
      {children}
    </motion.div>
  );
}

export function Stat({ label, value, hint, accent = false }: { label: string; value: ReactNode; hint?: ReactNode; accent?: boolean }) {
  return (
    <div className={`rounded-2xl p-4 ${accent ? 'bg-brand shadow-lg shadow-brand/30' : 'bg-white/[0.04]'}`}>
      <p className="text-xs font-bold tracking-widest text-white/50 uppercase">{label}</p>
      <p className="mt-1 text-3xl font-extrabold tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-white/50">{hint}</p>}
    </div>
  );
}

export function Btn({
  children,
  onClick,
  variant = 'soft',
  disabled,
  className = '',
  type = 'button',
  title,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'soft' | 'danger' | 'ghost' | 'brand';
  disabled?: boolean;
  className?: string;
  type?: 'button' | 'submit';
  title?: string;
}) {
  const styles = {
    primary: 'bg-white text-ink hover:bg-white/90',
    brand: 'bg-brand text-white hover:brightness-110 shadow-lg shadow-brand/30',
    soft: 'bg-white/[0.07] text-white hover:bg-white/[0.12]',
    danger: 'bg-red-500/15 text-red-200 hover:bg-red-500/25',
    ghost: 'text-white/60 hover:bg-white/5 hover:text-white',
  }[variant];
  return (
    <button
      type={type}
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

/** Botón que pide confirmación antes de hacer algo importante. */
export function ConfirmBtn({
  children,
  title,
  text,
  confirmLabel = 'Sí, adelante',
  onConfirm,
  variant = 'soft',
  className,
  disabled,
  extra,
}: {
  children: ReactNode;
  title: string;
  text?: ReactNode;
  confirmLabel?: string;
  onConfirm: () => Promise<void> | void;
  variant?: 'primary' | 'soft' | 'danger' | 'ghost' | 'brand';
  className?: string;
  disabled?: boolean;
  extra?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Btn variant={variant} className={className} onClick={() => setOpen(true)} disabled={disabled}>
        {children}
      </Btn>
      <Modal open={open} onClose={() => !busy && setOpen(false)} className="bg-[#1a1520]">
        <h2 className="pr-8 text-xl font-extrabold">{title}</h2>
        {text && <div className="mt-2 text-white/65">{text}</div>}
        {extra}
        <div className="mt-6 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
            Cancelar
          </Btn>
          <Btn
            variant={variant === 'danger' ? 'danger' : 'brand'}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
                setOpen(false);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? 'Un momento…' : confirmLabel}
          </Btn>
        </div>
      </Modal>
    </>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2.5 select-none">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 rounded-full transition ${checked ? 'bg-brand' : 'bg-white/15'}`}
      >
        <motion.span layout className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow" style={{ left: checked ? 22 : 2 }} transition={{ type: 'spring', stiffness: 500, damping: 30 }} />
      </button>
      {label && <span className="text-sm">{label}</span>}
    </label>
  );
}

export function Empty({ icon, title, text, action }: { icon: string; title: string; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-white/10 p-10 text-center">
      <div className="text-5xl">{icon}</div>
      <p className="mt-3 text-lg font-bold">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-md text-sm text-white/50">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export const timeAgo = (iso: string) => {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'hace un momento';
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`;
  return new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};
