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
  { to: '/museo', label: 'Museo' },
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
        <div ref={ref} className="relative">
          {/* La "O" de OHANA es el botón del menú: un círculo con la altura de la O de la fuente
              (0,77 em), a la altura de las mayúsculas y con el mismo hueco que habría entre O y H. */}
          <div
            className={`flex items-start leading-none font-medium tracking-tight transition-[font-size,color] duration-500 ${
              scrolled ? 'text-[44px] text-white' : 'text-[58px] text-ink'
            }`}
          >
            <button
              onClick={() => setOpen((o) => !o)}
              className={`relative mt-[0.1em] grid size-[0.77em] shrink-0 place-items-center rounded-full shadow-[0_0.06em_0.2em_rgb(0_0_0/0.25)] transition-colors duration-500 before:absolute before:-inset-2 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${
                scrolled ? 'bg-white hover:bg-white/85' : 'bg-ink hover:bg-[#4a4a4a]'
              }`}
              aria-expanded={open}
              aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
            >
              <span className="relative block h-[0.28em] w-[0.34em]">
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    className={`absolute left-0 h-[0.042em] w-full rounded-full transition-colors duration-500 ${scrolled ? 'bg-ink' : 'bg-white'}`}
                    style={{ top: `calc(${i * 50}% - 0.021em)` }}
                    animate={
                      open
                        ? i === 1
                          ? { opacity: 0, scaleX: 0.3 }
                          : { rotate: i === 0 ? 45 : -45, y: i === 0 ? '0.14em' : '-0.14em' }
                        : { rotate: 0, y: 0, opacity: 1, scaleX: 1 }
                    }
                    transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  />
                ))}
              </span>
            </button>
            <Link to="/" className="ml-[0.01em]" aria-label="Premios Ohana, inicio">
              HANA
            </Link>
          </div>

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
