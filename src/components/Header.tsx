import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useEdition } from '../lib/edition';
import AppButton from './AppButton';

const links = [
  { to: '/#inicio', label: 'Inicio' },
  { to: '/#que-son', label: '¿Qué son?' },
  { to: '/#nominados', label: 'Nominados' },
  { to: '/#ultima-gala', label: 'Última gala' },
  { to: '/#ganadores', label: 'Ganadores' },
  { to: '/votar', label: 'Votación' },
  { to: '/juego', label: 'Juego de cartas' },
  { to: '/#contacto', label: 'Contacto' },
];

export default function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { scrollY } = useScroll();
  const ref = useRef<HTMLDivElement>(null);
  const { edition } = useEdition();
  const location = useLocation();
  const votingOpen = edition?.phase === 'fase1' || edition?.phase === 'fase2';

  useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 40));
  useEffect(() => setOpen(false), [location]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${
        scrolled ? 'bg-brand-900/70 py-2 shadow-lg shadow-black/10 backdrop-blur-xl' : 'py-4'
      }`}
      style={{ paddingTop: `max(${scrolled ? '0.5rem' : '1rem'}, env(safe-area-inset-top))` }}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6">
        <div ref={ref} className="relative flex items-center">
          {/* La "O" de OHANA es el botón del menú */}
          <button
            onClick={() => setOpen((o) => !o)}
            className={`relative z-10 grid place-items-center rounded-full bg-ink shadow-lg transition-all duration-500 hover:bg-[#555] ${
              scrolled ? 'h-11 w-11' : 'h-14 w-14'
            }`}
            aria-expanded={open}
            aria-label="Abrir menú"
          >
            <span className="relative block h-4 w-5">
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className="absolute left-0 h-0.5 w-5 rounded bg-white"
                  style={{ top: `${i * 7}px` }}
                  animate={
                    open
                      ? i === 1
                        ? { opacity: 0 }
                        : { rotate: i === 0 ? 45 : -45, y: i === 0 ? 7 : -7 }
                      : { rotate: 0, y: 0, opacity: 1 }
                  }
                />
              ))}
            </span>
          </button>
          <Link
            to="/"
            className={`-ml-0.5 font-medium tracking-tight text-ink transition-all duration-500 ${
              scrolled ? 'text-[44px] leading-none text-white' : 'text-[58px] leading-none'
            }`}
            style={{ fontStretch: '90%' }}
            aria-label="Premios Ohana, inicio"
          >
            HANA
          </Link>

          <AnimatePresence>
            {open && (
              <motion.nav
                className="absolute top-full left-0 mt-3 w-60 overflow-hidden rounded-2xl bg-ink/95 p-2 shadow-2xl backdrop-blur-xl"
                initial={{ opacity: 0, y: -10, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.96 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              >
                {links.map((l, i) => (
                  <motion.div key={l.to} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.03 * i }}>
                    <Link
                      to={l.to}
                      className="block rounded-xl px-4 py-2.5 text-sm font-semibold tracking-wider uppercase transition hover:bg-white hover:text-ink"
                    >
                      {l.label}
                    </Link>
                  </motion.div>
                ))}
              </motion.nav>
            )}
          </AnimatePresence>
        </div>

        <div className="flex items-center gap-2">
          <AppButton />
          {votingOpen && location.pathname !== '/votar' && (
            <Link to="/votar" className="btn-primary hidden px-5 py-2 text-sm sm:inline-flex">
              Votar ahora
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
