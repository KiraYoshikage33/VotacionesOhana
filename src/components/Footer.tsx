import { Link } from 'react-router-dom';
import { easterEgg, socials } from '../content/site';
import { motion, useScroll, useTransform } from 'motion/react';
import { useRef } from 'react';

const columns = [
  {
    title: 'Gala',
    links: [
      { label: 'Acerca de', to: '/#que-son' },
      { label: 'Ganadores', to: '/#ganadores' },
      { label: 'Museo', to: '/museo' },
      { label: 'Invitaciones', href: easterEgg },
    ],
  },
  {
    title: 'Votaciones',
    links: [
      { label: 'Votar', to: '/votar' },
      { label: 'Reglas', to: '/votar?reglas=1' },
      { label: 'Seguridad en el proceso', href: easterEgg },
      { label: 'Juego de cartas', to: '/juego' },
    ],
  },
  {
    title: 'Soporte',
    links: [
      { label: 'Contacto', href: `mailto:${socials.email}` },
      { label: 'Reportar un problema', href: `mailto:${socials.email}?subject=Problema%20en%20la%20web` },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Términos y condiciones', href: easterEgg },
      { label: 'Política de privacidad', href: easterEgg },
    ],
  },
];

export default function Footer() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] });
  const x = useTransform(scrollYProgress, [0, 1], ['-8%', '0%']);
  const opacity = useTransform(scrollYProgress, [0, 1], [0.2, 1]);

  return (
    <footer id="contacto" ref={ref} className="relative overflow-hidden bg-charcoal pt-16 pb-8 text-white" style={{ paddingBottom: 'max(2rem, env(safe-area-inset-bottom))' }}>
      <div className="mx-auto grid max-w-5xl grid-cols-2 gap-10 px-6 sm:grid-cols-3 lg:grid-cols-5">
        {columns.map((c) => (
          <div key={c.title}>
            <h3 className="mb-4 text-sm font-bold tracking-widest uppercase">{c.title}</h3>
            <ul className="space-y-2.5">
              {c.links.map((l) => (
                <li key={l.label}>
                  {'to' in l && l.to ? (
                    <Link to={l.to} className="text-sm text-white/55 transition hover:text-white">
                      {l.label}
                    </Link>
                  ) : (
                    <a href={l.href} target="_blank" rel="noreferrer" className="text-sm text-white/55 transition hover:text-white">
                      {l.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="col-span-2 sm:col-span-1">
          <h3 className="mb-4 text-sm font-bold tracking-widest uppercase">Síguenos</h3>
          <div className="flex gap-3 text-sm">
            <a href={socials.instagram} target="_blank" rel="noreferrer" className="text-white/55 transition hover:text-white">
              Instagram
            </a>
            <span className="text-white/25">|</span>
            <a href={socials.youtube} target="_blank" rel="noreferrer" className="text-white/55 transition hover:text-white">
              YouTube
            </a>
          </div>
          <a href={`mailto:${socials.email}`} className="mt-2 block text-sm break-all text-white/55 transition hover:text-white">
            {socials.email}
          </a>
        </div>
      </div>

      <motion.div style={{ x, opacity }} className="mt-12 text-center leading-none font-medium tracking-tighter select-none">
        <span className="text-[26vw] sm:text-[190px]">OHANA</span>
        <span className="align-top text-[6vw] sm:text-[40px]">®</span>
      </motion.div>
      <p className="mt-4 text-center text-xs text-white/40">© {new Date().getFullYear()} Premios Ohana. Todos los derechos reservados.</p>
    </footer>
  );
}
