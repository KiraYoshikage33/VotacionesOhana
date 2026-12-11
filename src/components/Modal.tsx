import { AnimatePresence, motion } from 'motion/react';
import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface Props {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** 'panel' = ventana centrada; 'bare' = contenido libre (fotos, vídeos) */
  variant?: 'panel' | 'bare';
  className?: string;
  labelledBy?: string;
  dismissable?: boolean;
}

export default function Modal({ open, onClose, children, variant = 'panel', className = '', labelledBy, dismissable = true }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && dismissable && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose, dismissable]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-end justify-center p-0 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby={labelledBy}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={() => dismissable && onClose()} />
          {variant === 'panel' ? (
            <motion.div
              className={`relative z-10 max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-charcoal p-6 text-white shadow-2xl sm:max-w-lg sm:rounded-3xl sm:p-8 ${className}`}
              initial={{ y: 60, opacity: 0, scale: 0.97 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 40, opacity: 0, scale: 0.98 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            >
              {dismissable && (
                <button
                  onClick={onClose}
                  className="absolute top-4 right-4 grid h-9 w-9 place-items-center rounded-full bg-white/10 text-lg transition hover:bg-white/20"
                  aria-label="Cerrar"
                >
                  ✕
                </button>
              )}
              {children}
            </motion.div>
          ) : (
            <motion.div
              className={`relative z-10 flex max-h-full w-full items-center justify-center ${className}`}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: 'spring', damping: 26, stiffness: 300 }}
              onClick={(e) => e.target === e.currentTarget && dismissable && onClose()}
            >
              {children}
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
