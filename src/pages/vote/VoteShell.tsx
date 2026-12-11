import { motion } from 'motion/react';
import BrandLogo from '../../components/BrandLogo';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/** Marco común de las pantallas de votación. */
export default function VoteShell({ children, top, wide = false }: { children: ReactNode; top?: ReactNode; wide?: boolean }) {
  return (
    <div className="lattice relative min-h-dvh overflow-x-clip bg-brand">
      <div className="pointer-events-none fixed inset-0" aria-hidden="true">
        <div className="absolute -top-[20%] left-1/2 h-[60vmax] w-[60vmax] -translate-x-1/2 rounded-full bg-brand-400/25 blur-[120px]" />
        <div className="absolute -right-[20%] -bottom-[30%] h-[50vmax] w-[50vmax] rounded-full bg-brand-950/50 blur-[100px]" />
      </div>
      <header
        className="relative z-20 mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 pt-4 sm:px-6"
        style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
      >
        <Link to="/" className="flex shrink-0 items-center gap-2 rounded-full py-1 pr-3 transition hover:bg-white/10" aria-label="Volver al inicio">
          <BrandLogo className="w-11" draw={false} />
          <span className="hidden text-sm font-bold tracking-[0.25em] sm:inline">OHANA</span>
        </Link>
        <div className="min-w-0 flex-1">{top}</div>
      </header>
      <main className={`relative z-10 mx-auto px-4 pt-6 pb-36 sm:px-6 ${wide ? 'max-w-6xl' : 'max-w-xl'}`}>{children}</main>
    </div>
  );
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -16, scale: 0.98 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className={`glass rounded-[2rem] p-6 shadow-2xl shadow-black/20 sm:p-10 ${className}`}
    >
      {children}
    </motion.div>
  );
}
