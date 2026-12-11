import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import BrandLogo from '../../components/BrandLogo';
import { useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import Countdown from '../../components/Countdown';
import LoopVideo from '../../components/LoopVideo';
import YouTubeCard from '../../components/YouTubeCard';
import { useEdition } from '../../lib/edition';

function Sparkles() {
  const dots = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        top: Math.random() * 100,
        size: 2 + Math.random() * 4,
        delay: Math.random() * 6,
        dur: 5 + Math.random() * 6,
      })),
    [],
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {dots.map((d) => (
        <motion.span
          key={d.id}
          className="absolute rounded-full bg-white"
          style={{ left: `${d.left}%`, top: `${d.top}%`, width: d.size, height: d.size, boxShadow: '0 0 12px 2px rgb(255 255 255 / 0.6)' }}
          animate={{ y: [0, -40, 0], opacity: [0, 0.9, 0] }}
          transition={{ duration: d.dur, delay: d.delay, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
    </div>
  );
}

function Status() {
  const { edition, loading } = useEdition();
  if (loading) return <div className="h-14" />;
  if (!edition) {
    return <p className="text-lg text-white/80">Muy pronto, nueva edición.</p>;
  }

  switch (edition.phase) {
    case 'fase1':
    case 'fase2':
      return (
        <div className="flex flex-col items-center gap-4">
          <span className="glass inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold">
            <span className="h-2 w-2 animate-pulse rounded-full bg-green-400" />
            {edition.phase === 'fase1' ? 'Fase 1 de votación abierta' : '¡Fase final abierta!'}
          </span>
          <Link to="/votar" className="btn-outline px-10 py-4 text-2xl shadow-2xl shadow-black/30 sm:text-3xl">
            Votar ahora
          </Link>
        </div>
      );
    case 'entre_fases':
      return (
        <div className="flex flex-col items-center gap-4">
          <span className="glass rounded-full px-4 py-1.5 text-sm font-semibold">Fase 1 terminada · recuento en marcha</span>
          {edition.open_tiebreaks > 0 ? (
            <Link to="/desempate" className="btn-outline px-8 py-4 text-xl">
              ⚖️ ¡Hay desempates! Vota aquí
            </Link>
          ) : (
            <p className="max-w-md text-white/80">La fase final se abrirá muy pronto. Activa los avisos con la campana de arriba para enterarte el primero.</p>
          )}
        </div>
      );
    case 'finalizada':
      return (
        <div className="flex flex-col items-center gap-3">
          <span className="glass rounded-full px-4 py-1.5 text-sm font-semibold">Votación terminada</span>
          <p className="max-w-md text-lg text-white/85">Los ganadores se desvelarán en la gala. ¡Nos vemos allí!</p>
        </div>
      );
    default:
      return (
        <div className="flex flex-col items-center gap-4">
          {edition.opens_at && new Date(edition.opens_at) > new Date() ? (
            <>
              <span className="eyebrow">La votación se abre en</span>
              <Countdown to={edition.opens_at} />
            </>
          ) : (
            <span className="glass rounded-full px-4 py-1.5 text-sm font-semibold">La votación todavía no está abierta</span>
          )}
          <Link to="/votar" className="btn-outline mt-2 px-8 py-3 text-xl">
            Votar ahora
          </Link>
        </div>
      );
  }
}

export default function Hero() {
  const ref = useRef<HTMLElement>(null);
  const { edition } = useEdition();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 });
  const bandY = useTransform(smooth, [0, 1], ['0%', '55%']);
  const bandScale = useTransform(smooth, [0, 1], [1, 1.25]);
  const logoY = useTransform(smooth, [0, 1], ['0%', '-35%']);
  const logoScale = useTransform(smooth, [0, 1], [1, 0.75]);
  const fade = useTransform(smooth, [0, 0.7], [1, 0]);
  const glowY = useTransform(smooth, [0, 1], ['0%', '30%']);

  return (
    <section id="inicio" ref={ref} className="grain relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden bg-brand pt-28 pb-24">
      <motion.div style={{ y: glowY }} className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute top-[10%] left-1/2 h-[70vmax] w-[70vmax] -translate-x-1/2 rounded-full bg-brand-400/30 blur-[120px]" />
        <div className="absolute -bottom-[20%] -left-[10%] h-[50vmax] w-[50vmax] rounded-full bg-brand-950/60 blur-[100px]" />
      </motion.div>
      <div className="lattice pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />

      {/* La tira de fotos de siempre, ahora en vídeo y con parallax */}
      <motion.div style={{ y: bandY, scale: bandScale }} className="absolute top-[34%] left-0 w-full sm:top-[30%]" aria-hidden="true">
        <LoopVideo name="GifFondoMor" eager className="h-[22vw] min-h-[130px] w-full object-cover opacity-80 mix-blend-luminosity sm:h-[14vw] sm:max-h-[260px]" />
        <div className="absolute inset-0 bg-gradient-to-b from-brand via-transparent to-brand" />
        <div className="absolute inset-0 bg-brand/30" />
      </motion.div>

      <Sparkles />

      <motion.div style={{ y: logoY, scale: logoScale, opacity: fade }} className="relative z-10 flex flex-col items-center px-6 text-center">
        <motion.p
          className="eyebrow mb-4"
          initial={{ opacity: 0, letterSpacing: '0.6em' }}
          animate={{ opacity: 0.8, letterSpacing: '0.3em' }}
          transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
        >
          {edition?.name ?? 'Premios Ohana'}
        </motion.p>
        <motion.div
          className="w-[min(78vw,420px)] drop-shadow-[0_20px_60px_rgba(0,0,0,0.35)]"
          initial={{ opacity: 0, scale: 0.85, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: [0, -10, 0] }}
          transition={{ opacity: { duration: 1 }, scale: { duration: 1.2, ease: [0.16, 1, 0.3, 1] }, y: { duration: 6, repeat: Infinity, ease: 'easeInOut', delay: 1.2 } }}
        >
          <BrandLogo className="w-full" alt="Premios Ohana" />
        </motion.div>
        <motion.div className="mt-8" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.8 }}>
          <Status />
        </motion.div>
      </motion.div>

      {edition?.trailer_url && (
        <motion.div
          style={{ opacity: fade }}
          className="relative z-10 mt-14 w-full max-w-[280px] px-4 lg:absolute lg:right-10 lg:bottom-28 lg:mt-0"
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.9, duration: 0.8 }}
        >
          <YouTubeCard url={edition.trailer_url} title={`Tráiler oficial ${edition.name.replace('Premios Ohana ', '')}`} />
        </motion.div>
      )}

      <motion.a
        href="#que-son"
        style={{ opacity: fade }}
        className="absolute bottom-6 left-1/2 z-10 -translate-x-1/2 text-white/70"
        animate={{ y: [0, 8, 0] }}
        transition={{ duration: 2, repeat: Infinity }}
        aria-label="Bajar"
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </motion.a>
    </section>
  );
}
