import { AnimatePresence, motion, useScroll, useTransform, type MotionValue } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import LoopVideo from '../../components/LoopVideo';
import Reveal from '../../components/Reveal';
import YouTubeCard from '../../components/YouTubeCard';
import { useLightbox } from '../../components/Lightbox';
import { aboutClips, group, lastGala, members, mvpWinners } from '../../content/site';
import { mediaUrl } from '../../lib/media';

/* ------------------------------------------------------------------ ¿Qué son? */
function ParallaxClip({ name, progress, speed, offset }: { name: string; progress: MotionValue<number>; speed: number; offset: boolean }) {
  const y = useTransform(progress, [0, 1], [speed, -speed]);
  return (
    <motion.div style={{ y }} className={`w-[62vw] max-w-[260px] shrink-0 snap-center sm:w-auto ${offset ? 'sm:mt-16' : ''}`}>
      <div className="overflow-hidden rounded-3xl shadow-2xl shadow-black/25 ring-1 ring-black/5">
        <LoopVideo name={name} className="aspect-[3/4] w-full object-cover" />
      </div>
    </motion.div>
  );
}

export function About() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });

  return (
    <section id="que-son" ref={ref} className="relative bg-mist py-20 text-ink sm:py-28">
      <div className="mx-auto max-w-4xl px-6 text-center">
        <Reveal>
          <p className="eyebrow mb-3 text-brand">La gala</p>
          <h2 className="section-title">¿Qué son los Premios Ohana?</h2>
        </Reveal>
        <Reveal delay={0.1} className="mt-8 space-y-5 text-lg leading-relaxed text-ink/80 sm:text-xl">
          <p>
            Los Premios Ohana son la gala de premios del aclamado grupo <b className="text-ink">«{group}»</b>, donde reconocemos los méritos individuales, comunes e
            incluso abstractos de todo el año.
          </p>
          <p>
            Además de una «Ohana» previa, una tarde de ocio todos juntos para cerrar con broche de oro, en la gala se entregan los premios de cada categoría a sus
            ganadores.
          </p>
          <p>La gala se celebra en Semana Santa, y de una Semana Santa a la siguiente es cuando se recopilan los nominados.</p>
          <p>
            Buscamos dar el reconocimiento merecido a quienes se lo han ganado. Lo más importante es pasarlo bien: no se trata de desmerecer a nadie, sino de estar
            todos juntos y disfrutar.
          </p>
        </Reveal>
      </div>

      <div className="no-scrollbar mx-auto mt-14 flex max-w-6xl snap-x snap-mandatory gap-5 overflow-x-auto px-6 pb-6 sm:grid sm:grid-cols-5 sm:overflow-visible">
        {aboutClips.map((c, i) => (
          <ParallaxClip key={c} name={c} progress={scrollYProgress} speed={i % 2 ? 40 : 70} offset={i % 2 === 1} />
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Nominados (miembros) */
function MemberCard({ m, i }: { m: (typeof members)[number]; i: number }) {
  const open = useLightbox();
  const [flipped, setFlipped] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  return (
    <Reveal delay={(i % 5) * 0.06} y={40}>
      <button
        className="group relative block aspect-[3/4] w-full [perspective:900px]"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setTilt({ x: ((e.clientY - r.top) / r.height - 0.5) * -12, y: ((e.clientX - r.left) / r.width - 0.5) * 12 });
        }}
        onMouseEnter={() => setFlipped(true)}
        onMouseLeave={() => {
          setFlipped(false);
          setTilt({ x: 0, y: 0 });
        }}
        onClick={() => (flipped ? open({ type: 'image', src: m.card, alt: `Carta de ${m.name}` }) : setFlipped(true))}
        aria-label={`Ver la carta de ${m.name}`}
      >
        <motion.div
          className="relative h-full w-full [transform-style:preserve-3d]"
          animate={{ rotateY: (flipped ? 180 : 0) + tilt.y, rotateX: tilt.x }}
          transition={{ type: 'spring', stiffness: 160, damping: 18 }}
        >
          <div className="absolute inset-0 overflow-hidden rounded-2xl shadow-xl ring-2 ring-white/0 transition group-hover:ring-white/70 [backface-visibility:hidden]">
            <img src={mediaUrl(m.photo)} alt={m.name} loading="lazy" className="h-full w-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 pt-10 text-left text-sm font-bold">{m.name}</div>
          </div>
          <div className="absolute inset-0 overflow-hidden rounded-2xl shadow-xl [backface-visibility:hidden] [transform:rotateY(180deg)]">
            <img src={mediaUrl(m.card)} alt={`Carta de ${m.name}`} loading="lazy" className="h-full w-full object-cover" />
          </div>
        </motion.div>
      </button>
    </Reveal>
  );
}

export function Members() {
  return (
    <section id="nominados" className="relative bg-brand py-20 sm:py-28">
      <div className="mx-auto max-w-5xl px-6 text-center">
        <Reveal>
          <p className="eyebrow mb-3">La plantilla</p>
          <h2 className="section-title">Nominados a los premios</h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-white/80">
            El número de nominados ha ido creciendo edición tras edición, y en esta se reducen a estos diez. Pasa el ratón (o toca) para ver su carta.
          </p>
        </Reveal>
        <div className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 md:grid-cols-5">
          {members.map((m, i) => (
            <MemberCard key={m.name} m={m} i={i} />
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Última gala */
function DiplomaCarousel() {
  const open = useLightbox();
  const [[index, dir], setState] = useState<[number, number]>([0, 0]);
  const total = lastGala.diplomas.length;
  const go = useCallback((d: number) => setState(([i]) => [(i + d + total) % total, d]), [total]);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => go(1), 6000);
    return () => clearInterval(id);
  }, [go, paused, index]);

  return (
    <div className="w-full" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="relative aspect-[1.414/1] w-full overflow-hidden rounded-2xl bg-black/5 shadow-2xl shadow-black/30">
        <AnimatePresence initial={false} custom={dir}>
          <motion.img
            key={index}
            src={mediaUrl(lastGala.diplomas[index])}
            alt={`Diploma ${index + 1}`}
            custom={dir}
            variants={{
              enter: (d: number) => ({ x: d >= 0 ? '100%' : '-100%', opacity: 0.4 }),
              center: { x: 0, opacity: 1 },
              exit: (d: number) => ({ x: d >= 0 ? '-100%' : '100%', opacity: 0.4 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.6}
            onDragEnd={(_, info) => {
              if (info.offset.x < -60) go(1);
              else if (info.offset.x > 60) go(-1);
            }}
            onClick={() => open({ type: 'image', src: lastGala.diplomas[index] })}
            className="absolute inset-0 h-full w-full cursor-grab object-contain active:cursor-grabbing"
          />
        </AnimatePresence>
        {[-1, 1].map((d) => (
          <button
            key={d}
            onClick={() => go(d)}
            className={`absolute top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-ink shadow-lg backdrop-blur transition hover:scale-110 hover:bg-white ${
              d < 0 ? 'left-3' : 'right-3'
            }`}
            aria-label={d < 0 ? 'Anterior' : 'Siguiente'}
          >
            {d < 0 ? '❮' : '❯'}
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-1.5">
        {lastGala.diplomas.map((_, i) => (
          <button
            key={i}
            onClick={() => setState([i, i > index ? 1 : -1])}
            className={`h-1.5 rounded-full transition-all duration-300 ${i === index ? 'w-8 bg-brand' : 'w-4 bg-ink/25 hover:bg-ink/50'}`}
            aria-label={`Diploma ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}

export function LastGala() {
  return (
    <section id="ultima-gala" className="relative bg-mist py-20 text-ink sm:py-28">
      <div className="mx-auto max-w-4xl px-6 text-center">
        <Reveal>
          <p className="eyebrow mb-3 text-brand">Edición {lastGala.edition}</p>
          <h2 className="section-title">Premiados de la última edición</h2>
        </Reveal>
        <Reveal delay={0.1} className="mt-8 space-y-5 text-lg leading-relaxed text-ink/80">
          <p>
            En la gala {lastGala.edition}, tras varias votaciones y fases, se repartieron {lastGala.awards} premios distintos a sus ganadores: algunos individuales, otros
            grupales y otros que, a día de hoy, siguen sin un ganador claro.
          </p>
          <p>
            Los premios y los nominados de cada edición se eligen en consenso entre todos los miembros del grupo. Cada ganador recibe su diploma, y el MVP se lleva la
            estatuilla al «Mejor del año».
          </p>
        </Reveal>
      </div>
      <div className="mx-auto mt-12 grid max-w-6xl items-center gap-10 px-6 lg:grid-cols-[1fr_2.2fr_1fr]">
        <Reveal className="order-2 flex justify-center lg:order-1">
          <YouTubeCard url={lastGala.trailer} title="Tráiler oficial última gala" dark />
        </Reveal>
        <Reveal className="order-1 lg:order-2" delay={0.1}>
          <DiplomaCarousel />
        </Reveal>
        <Reveal className="order-3 flex justify-center" delay={0.2}>
          <YouTubeCard url={lastGala.fullGala} title="Vídeo de la gala completa" dark />
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Ganadores MVP */
export function Winners() {
  const open = useLightbox();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const trophyY = useTransform(scrollYProgress, [0, 1], [120, -80]);
  const trophyRotate = useTransform(scrollYProgress, [0, 1], [-6, 6]);
  const known = mvpWinners.filter((w) => w.name).length;

  return (
    <section id="ganadores" ref={ref} className="relative overflow-hidden bg-brand py-20 sm:py-28">
      <div className="pointer-events-none absolute top-1/2 left-1/2 h-[60vmax] w-[60vmax] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold/10 blur-[120px]" aria-hidden="true" />
      <div className="relative mx-auto max-w-5xl px-6 text-center">
        <Reveal>
          <p className="eyebrow mb-3">El trofeo Ohana</p>
          <h2 className="section-title">Ganadores del MVP</h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-white/80">
            La categoría principal es el MVP: el mejor del año en un promedio de todos los ámbitos. Hasta la fecha solo {known === 1 ? 'hay un ganador' : `hay ${known} ganadores`}{' '}
            de este anhelado premio.
          </p>
        </Reveal>

        <div className="relative mt-14">
          <div className="absolute top-[38%] right-[8%] left-[8%] hidden h-px bg-gradient-to-r from-transparent via-white/40 to-transparent sm:block" aria-hidden="true" />
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
            {mvpWinners.map((w, i) => (
              <Reveal key={w.edition} delay={i * 0.1} className="flex flex-col items-center">
                <button
                  disabled={!w.prize}
                  onClick={() => w.prize && open({ type: 'image', src: w.prize })}
                  className="group relative aspect-[3/4] w-full max-w-[170px] overflow-hidden rounded-2xl shadow-2xl ring-2 ring-white/10 transition enabled:hover:-translate-y-1 enabled:hover:ring-gold"
                >
                  {w.photo ? (
                    <img src={mediaUrl(w.photo)} alt={w.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                  ) : (
                    <div className="grid h-full w-full place-items-center bg-brand-900/60 text-7xl font-black text-white/70">
                      <motion.span animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 2.4, repeat: Infinity }}>
                        ?
                      </motion.span>
                    </div>
                  )}
                </button>
                <p className="mt-4 text-sm text-white/60">Ganador de la edición</p>
                <p className="text-xl font-extrabold">{w.edition}</p>
                {w.name && <p className="text-gold">{w.name}</p>}
              </Reveal>
            ))}
          </div>
        </div>

        <motion.img
          src="/media/OhanaTrofeo.webp"
          alt="Trofeo Ohana"
          style={{ y: trophyY, rotate: trophyRotate }}
          className="mx-auto mt-16 w-[min(60vw,260px)] drop-shadow-[0_30px_50px_rgba(0,0,0,0.45)]"
          loading="lazy"
        />
      </div>
    </section>
  );
}
