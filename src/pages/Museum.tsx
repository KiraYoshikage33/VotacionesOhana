import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../components/Modal';
import { museumRooms, museumTotal, type MuseumDiploma, type MuseumRoom } from '../content/museum';
import { mediaUrl } from '../lib/media';
import { numeralPath } from '../lib/numeral-svg';

const EASE = [0.16, 1, 0.3, 1] as const;

/* ------------------------------------------------------------------ fondo
   Una capa por sala con su color: se funden al pasar de una a otra. */
function Backdrop({ active }: { active: number }) {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden bg-[#0a0a0c]" aria-hidden="true">
      {museumRooms.map((r, i) => (
        <div
          key={r.season}
          className="absolute inset-0 transition-opacity duration-[1200ms] ease-out"
          style={{
            opacity: active === i ? 1 : 0,
            background: `radial-gradient(120% 85% at 50% -10%, color-mix(in oklab, ${r.color}, black 18%) 0%, color-mix(in oklab, ${r.color}, black 62%) 45%, color-mix(in oklab, ${r.color}, black 88%) 100%)`,
          }}
        />
      ))}
      {/* focos del techo */}
      <div className="museum-beams absolute inset-x-0 top-0 h-[90vh] opacity-70" />
      <div className="lattice absolute inset-0 opacity-40" />
      <div className="grain absolute inset-0" />
      <div className="absolute inset-0 bg-[radial-gradient(120%_100%_at_50%_40%,transparent_55%,rgb(0_0_0/0.55))]" />
    </div>
  );
}

/* ------------------------------------------------------------------ barra de arriba */
function TopBar({ active, onJump }: { active: number; onJump: (i: number) => void }) {
  const { scrollYProgress } = useScroll();
  const bar = useSpring(scrollYProgress, { stiffness: 200, damping: 40 });
  return (
    <div className="fixed inset-x-0 top-0 z-40" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <motion.div className="h-[3px] origin-left bg-white/80" style={{ scaleX: bar }} />
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:px-6">
        <Link to="/" className="glass rounded-full px-4 py-2 text-sm font-semibold text-white/90 transition hover:bg-white/20">
          ← Inicio
        </Link>
        <nav className="glass flex items-center gap-0.5 rounded-full p-1" aria-label="Salas del museo">
          {museumRooms.map((r, i) => (
            <button
              key={r.season}
              onClick={() => onJump(i)}
              className={`relative rounded-full px-2.5 py-1.5 text-xs font-bold tabular-nums transition sm:px-3.5 sm:text-sm ${active === i ? 'text-charcoal' : 'text-white/70 hover:text-white'}`}
              aria-current={active === i ? 'true' : undefined}
            >
              {active === i && <motion.span layoutId="room-pill" className="absolute inset-0 rounded-full bg-white" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
              <span className="relative flex items-center gap-1.5">
                <span className="hidden size-2 rounded-full sm:block" style={{ background: r.color, boxShadow: '0 0 0 1.5px rgb(255 255 255 / 0.6)' }} />
                {r.short}
              </span>
            </button>
          ))}
        </nav>
        <span className="hidden w-[92px] text-right text-sm font-extrabold tracking-wide md:block">Museo</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ entrada */
function Intro({ onJump }: { onJump: (i: number) => void }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 160]);
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0]);
  return (
    <section ref={ref} data-room={-1} className="relative grid min-h-dvh place-items-center px-5 pt-20 pb-28 text-center">
      <motion.div style={{ y, opacity: fade }} className="max-w-4xl">
        <motion.p className="eyebrow" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 0.7, y: 0 }} transition={{ duration: 0.8, ease: EASE }}>
          Exposición permanente
        </motion.p>
        <h1 className="mt-5 text-[clamp(64px,15vw,190px)] leading-[0.85] font-black tracking-[-0.04em]">
          {['Museo', 'Ohana'].map((w, i) => (
            <span key={w} className="block overflow-hidden pb-[0.06em]">
              <motion.span
                className={`block ${i ? 'museum-outline' : ''}`}
                initial={{ y: '105%' }}
                animate={{ y: 0 }}
                transition={{ duration: 1.1, delay: 0.15 + i * 0.12, ease: EASE }}
              >
                {w}
              </motion.span>
            </span>
          ))}
        </h1>
        <motion.p
          className="mx-auto mt-7 max-w-xl text-base text-pretty text-white/70 sm:text-lg"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.55, ease: EASE }}
        >
          {museumRooms.length} ediciones de los Premios Ohana, diploma a diploma. {museumTotal} premios colgados en orden, de la primera gala a la última.
        </motion.p>

        {/* la línea del tiempo en pequeño: cada sala con su color */}
        <motion.ol
          className="relative mx-auto mt-12 grid max-w-2xl grid-cols-4"
          initial="hidden"
          animate="show"
          variants={{ show: { transition: { staggerChildren: 0.09, delayChildren: 0.75 } } }}
        >
          <motion.span
            className="absolute top-[11px] right-[12.5%] left-[12.5%] h-px origin-left bg-white/30"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.2, delay: 0.7, ease: EASE }}
          />
          {museumRooms.map((r, i) => (
            <motion.li key={r.season} variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }} transition={{ duration: 0.7, ease: EASE }}>
              <button onClick={() => onJump(i)} className="group flex w-full flex-col items-center gap-2.5">
                <span
                  className="relative size-[22px] rounded-full ring-2 ring-white/80 transition group-hover:scale-125"
                  style={{ background: r.color, boxShadow: `0 0 24px ${r.color}` }}
                />
                <span className="text-lg font-extrabold tabular-nums sm:text-2xl">{r.short}</span>
                <span className="text-[11px] font-semibold tracking-wider text-white/50 uppercase">Sala {r.roman}</span>
              </button>
            </motion.li>
          ))}
        </motion.ol>
      </motion.div>

      <motion.div
        className="absolute bottom-8 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 text-xs font-semibold tracking-[0.25em] text-white/55 uppercase"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.4 }}
      >
        Entra
        <motion.span className="block h-9 w-px bg-white/50" animate={{ scaleY: [0.3, 1, 0.3], originY: 0 }} transition={{ duration: 2, repeat: Infinity }} />
      </motion.div>
    </section>
  );
}

/* ------------------------------------------------------------------ cuadro */
function useCenterDistance(x: MotionValue<number> | null, el: React.RefObject<HTMLElement | null>) {
  const center = useRef(0);
  const vw = useRef(typeof document === 'undefined' ? 1000 : document.documentElement.clientWidth);
  useLayoutEffect(() => {
    const measure = () => {
      const n = el.current;
      if (!n) return;
      center.current = n.offsetLeft + n.offsetWidth / 2;
      vw.current = document.documentElement.clientWidth;
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [el]);
  const zero = useMotionValue(0);
  // distancia del cuadro al centro de la pantalla, en anchos de pantalla (0 = en el centro)
  return useTransform(x ?? zero, (v) => (x ? (center.current + v - vw.current / 2) / vw.current : 0));
}

function Frame({ room, d, x, mvp, onOpen }: { room: MuseumRoom; d: MuseumDiploma; x: MotionValue<number> | null; mvp: boolean; onOpen: () => void }) {
  const ref = useRef<HTMLElement>(null);
  const dist = useCenterDistance(x, ref);
  const rotateY = useTransform(dist, (v) => Math.max(-24, Math.min(24, -v * 30)));
  const scale = useTransform(dist, (v) => 1 - Math.min(Math.abs(v), 1) * 0.14);
  const opacity = useTransform(dist, (v) => 1 - Math.min(Math.abs(v), 1.1) * 0.45);
  const lift = useTransform(dist, (v) => Math.min(Math.abs(v), 1) * 26);
  const w = `min(${mvp ? 80 : 74}vw, calc(${mvp ? 56 : 48}dvh * ${room.ratio}))`;

  return (
    <motion.figure
      ref={ref}
      className="group relative shrink-0"
      style={x ? { rotateY, scale, opacity, y: lift, transformPerspective: 1400 } : undefined}
    >
      {/* foco */}
      <div className="pointer-events-none absolute -top-[42%] right-[-25%] left-[-25%] h-[80%] bg-[radial-gradient(50%_60%_at_50%_0%,rgb(255_255_255/0.2),transparent_70%)] opacity-80 transition duration-700 group-hover:opacity-100" />
      {mvp && (
        <span className="absolute -top-11 left-1/2 z-10 -translate-x-1/2 rounded-full bg-gradient-to-b from-[#fff1b8] to-[#e2b23d] px-4 py-1.5 text-xs font-extrabold tracking-[0.2em] whitespace-nowrap text-[#3d2a02] uppercase shadow-lg">
          ★ Pieza central
        </span>
      )}
      <button
        onClick={onOpen}
        className={`relative block rounded-[4px] p-[clamp(7px,0.9vw,13px)] shadow-[0_60px_90px_-35px_rgb(0_0_0/0.85),0_0_0_1px_rgb(255_255_255/0.08)] transition duration-500 ease-out group-hover:-translate-y-2 group-hover:shadow-[0_70px_100px_-30px_rgb(0_0_0/0.9),0_0_0_1px_rgb(255_255_255/0.15)] ${
          mvp ? 'bg-[linear-gradient(145deg,#fff1b8,#e2b23d_35%,#9a6a0c_75%,#e9c25a)]' : 'bg-[linear-gradient(145deg,#38383c,#141416_55%,#2a2a2e)]'
        }`}
        aria-label={`Ver en grande: ${d.category}, ${room.label}`}
      >
        <div className="bg-[#f3f1ea] p-[clamp(9px,1.5vw,24px)] shadow-[inset_0_3px_10px_rgb(0_0_0/0.28)]">
          <img
            src={mediaUrl(d.src)}
            alt={`Diploma de ${d.category}, Premios Ohana ${room.label}`}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="block bg-white shadow-[0_2px_6px_rgb(0_0_0/0.25)]"
            style={{ width: w, aspectRatio: room.ratio }}
          />
        </div>
      </button>
      {/* cartela */}
      <figcaption className="mx-auto mt-5 flex w-fit max-w-full items-center gap-3 rounded-xl border border-white/10 bg-black/25 px-4 py-2.5 backdrop-blur-md">
        <span className="text-[11px] font-bold tracking-widest text-white/50 tabular-nums">Nº {String(d.n).padStart(2, '0')}</span>
        <span className="h-4 w-px bg-white/20" />
        <span className="text-sm font-bold sm:text-base">{d.category}</span>
      </figcaption>
    </motion.figure>
  );
}

/* ------------------------------------------------------------------ portada de cada sala */
function RoomTitle({ room }: { room: MuseumRoom }) {
  return (
    <div className="w-[min(86vw,720px)] shrink-0">
      <motion.p className="eyebrow" initial={{ opacity: 0, x: -20 }} whileInView={{ opacity: 0.75, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.8, ease: EASE }}>
        Sala {room.roman}
      </motion.p>
      <motion.h2
        className="museum-outline museum-fill mt-2 text-[clamp(104px,19vw,280px)] leading-[0.82] font-black tracking-[-0.05em] tabular-nums"
        style={{ ['--fill' as string]: `color-mix(in oklab, ${room.color}, white 30%)` }}
        initial={{ backgroundSize: '0% 100%' }}
        whileInView={{ backgroundSize: '100% 100%' }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 1.6, ease: EASE, delay: 0.2 }}
      >
        {room.short}
      </motion.h2>
      <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.9, delay: 0.35, ease: EASE }}>
        <h3 className="mt-6 text-3xl font-extrabold tracking-tight sm:text-4xl">{room.ordinal} edición</h3>
        <p className="mt-2 text-base text-white/70 sm:text-lg">Gala celebrada el {room.galaDate}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <span className="glass rounded-full px-4 py-2 text-sm font-semibold">{room.diplomas.length} premios</span>
          {room.mvp && <span className="glass rounded-full px-4 py-2 text-sm font-semibold">MVP · {room.mvp}</span>}
        </div>
        <p className="mt-10 flex items-center gap-3 text-sm font-semibold text-white/55">
          Sigue bajando para recorrer la sala
          <motion.span animate={{ x: [0, 8, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}>
            →
          </motion.span>
        </p>
      </motion.div>
    </div>
  );
}

/* ------------------------------------------------------------------ sala: galería horizontal que avanza con el scroll */
function Room({ room, index, onOpen, reduce }: { room: MuseumRoom; index: number; onOpen: (i: number) => void; reduce: boolean }) {
  const section = useRef<HTMLElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const [travel, setTravel] = useState(0);
  const [padEnd, setPadEnd] = useState(24);

  useLayoutEffect(() => {
    if (reduce) return;
    const measure = () => {
      const r = rail.current;
      if (!r) return;
      const vw = document.documentElement.clientWidth;
      // al final de la sala el MVP (el último cuadro) queda justo en el centro
      const lastFrame = r.querySelector('figure:last-of-type button') as HTMLElement | null;
      const pad = lastFrame ? Math.max(0, Math.round(vw / 2 - lastFrame.offsetWidth / 2)) : 24;
      setPadEnd(pad);
      const current = parseFloat(getComputedStyle(r).paddingRight) || 0;
      setTravel(Math.max(0, r.offsetWidth - current + pad - vw));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(rail.current!);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [reduce]);

  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] });
  const raw = useTransform(scrollYProgress, [0, 1], [0, -travel]);
  const x = useSpring(raw, { stiffness: 260, damping: 42, mass: 0.35 });
  const fill = useSpring(scrollYProgress, { stiffness: 200, damping: 40 });
  const last = room.diplomas.length - 1;

  if (reduce)
    return (
      <section data-room={index} id={`sala-${room.season}`} className="relative px-5 py-24 sm:px-10">
        <RoomTitle room={room} />
        <div className="mt-16 grid gap-x-10 gap-y-20 sm:grid-cols-2 xl:grid-cols-3">
          {room.diplomas.map((d, i) => (
            <Frame key={d.n} room={room} d={d} x={null} mvp={i === last} onOpen={() => onOpen(i)} />
          ))}
        </div>
      </section>
    );

  return (
    <section ref={section} data-room={index} id={`sala-${room.season}`} className="relative" style={{ height: `calc(${travel}px + 100dvh)` }}>
      <div className="sticky top-0 h-dvh overflow-hidden">
        <motion.div
          ref={rail}
          style={{ x, paddingRight: padEnd }}
          className="flex h-full w-max items-center gap-[clamp(48px,7vw,130px)] pl-[7vw] will-change-transform"
        >
          <RoomTitle room={room} />
          {room.diplomas.map((d, i) => (
            <Frame key={d.n} room={room} d={d} x={x} mvp={i === last} onOpen={() => onOpen(i)} />
          ))}
        </motion.div>

        {/* línea del tiempo de la sala */}
        <div className="pointer-events-none absolute inset-x-[7vw] bottom-[max(3.5dvh,18px)]">
          <div className="mb-2.5 flex items-end justify-between text-[11px] font-bold tracking-[0.2em] text-white/55 uppercase">
            <span>
              Sala {room.roman} · {room.label}
            </span>
            <span className="tabular-nums">{room.diplomas.length} diplomas</span>
          </div>
          <div className="relative h-[3px] rounded-full bg-white/15">
            <motion.div className="absolute inset-y-0 left-0 w-full origin-left rounded-full" style={{ scaleX: fill, background: `linear-gradient(90deg, ${room.color}, white)` }} />
            {room.diplomas.map((d, i) => (
              <Tick key={d.n} at={(i + 1) / (room.diplomas.length + 1)} progress={scrollYProgress} gold={i === last} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Tick({ at, progress, gold }: { at: number; progress: MotionValue<number>; gold: boolean }) {
  const on = useTransform(progress, (p) => (p >= at ? 1 : 0.35));
  const s = useTransform(progress, (p) => (p >= at ? 1 : 0.7));
  return (
    <motion.span
      className={`absolute top-1/2 size-[9px] -translate-x-1/2 -translate-y-1/2 rounded-full ${gold ? 'bg-gold' : 'bg-white'}`}
      style={{ left: `${at * 100}%`, opacity: on, scale: s }}
    />
  );
}

/* ------------------------------------------------------------------ salida: la sala que falta */
function Outro({ index }: { index: number }) {
  const v = numeralPath('V');
  return (
    <section data-room={index} className="relative grid min-h-dvh place-items-center px-5 py-28 text-center">
      <div className="max-w-2xl">
        <motion.p className="eyebrow" initial={{ opacity: 0 }} whileInView={{ opacity: 0.7 }} viewport={{ once: true }}>
          Sala V · 2026/27
        </motion.p>
        <motion.svg
          viewBox={`-6 -6 ${v.width + 12} 112`}
          className="mx-auto mt-6 h-[clamp(140px,26vw,240px)] overflow-visible"
          fill="none"
          stroke="white"
          strokeWidth={5.5}
          aria-hidden="true"
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.6 }}
        >
          {/* el mismo trazo que va detrás del logo, dibujándose */}
          {[...v.paths.matchAll(/d="([^"]+)"/g)].map((m, i) => (
            <motion.path
              key={i}
              d={m[1]}
              strokeLinejoin="round"
              variants={{ hidden: { pathLength: 0, opacity: 0.3 }, show: { pathLength: 1, opacity: 1 } }}
              transition={{ duration: 2.2, ease: EASE }}
              style={{ filter: 'drop-shadow(0 0 18px rgb(255 255 255 / 0.35))' }}
            />
          ))}
        </motion.svg>
        <motion.div initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.9, delay: 0.5, ease: EASE }}>
          <h2 className="section-title mt-8">La quinta edición se está escribiendo</h2>
          <p className="mx-auto mt-4 max-w-md text-white/65">Sus diplomas se colgarán en esta sala después de la gala.</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link to="/" className="btn-primary">
              Volver al inicio
            </Link>
            <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="btn-ghost">
              ↑ Recorrer otra vez
            </button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ visor */
function Viewer({ at, onClose, onMove }: { at: { room: number; i: number } | null; onClose: () => void; onMove: (d: number) => void }) {
  const room = at ? museumRooms[at.room] : null;
  const d = room && at ? room.diplomas[at.i] : null;
  useEffect(() => {
    if (!at) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') onMove(1);
      if (e.key === 'ArrowLeft') onMove(-1);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [at, onMove]);

  return (
    <Modal open={!!at} onClose={onClose} variant="bare" className="h-full flex-col gap-4">
      {room && d && (
        <>
          <motion.img
            key={d.full}
            src={mediaUrl(d.full)}
            alt={`Diploma de ${d.category}, Premios Ohana ${room.label}`}
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="max-h-[78dvh] max-w-[94vw] rounded-lg object-contain shadow-[0_40px_120px_rgb(0_0_0/0.7)]"
            style={{ aspectRatio: room.ratio }}
          />
          <div className="flex items-center gap-3">
            <button onClick={() => onMove(-1)} className="glass grid size-11 place-items-center rounded-full text-lg transition hover:bg-white/20" aria-label="Anterior">
              ‹
            </button>
            <div className="min-w-0 text-center">
              <p className="text-[11px] font-bold tracking-[0.2em] text-white/55 uppercase">
                Sala {room.roman} · {room.label} · Nº {String(d.n).padStart(2, '0')}
              </p>
              <p className="truncate text-lg font-extrabold">{d.category}</p>
            </div>
            <button onClick={() => onMove(1)} className="glass grid size-11 place-items-center rounded-full text-lg transition hover:bg-white/20" aria-label="Siguiente">
              ›
            </button>
          </div>
          <button onClick={onClose} className="glass absolute top-4 right-4 grid size-10 place-items-center rounded-full transition hover:bg-white/20" aria-label="Cerrar" style={{ marginTop: 'env(safe-area-inset-top)' }}>
            ✕
          </button>
        </>
      )}
    </Modal>
  );
}

/* ------------------------------------------------------------------ página */
export default function Museum() {
  const reduce = !!useReducedMotion();
  const [active, setActive] = useState(-1);
  const [viewer, setViewer] = useState<{ room: number; i: number } | null>(null);

  useEffect(() => {
    document.title = 'Museo · Premios Ohana';
    return () => {
      document.title = 'Premios Ohana';
    };
  }, []);

  // la sala que ocupa el centro de la pantalla manda en el color de fondo y en la barra
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setActive(Number((e.target as HTMLElement).dataset.room))),
      { rootMargin: '-50% 0px -50% 0px' },
    );
    document.querySelectorAll('[data-room]').forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [reduce]);

  const jump = useCallback((i: number) => {
    document.getElementById(`sala-${museumRooms[i].season}`)?.scrollIntoView({ behavior: 'smooth' });
  }, []);
  const move = useCallback(
    (step: number) =>
      setViewer((v) => {
        if (!v) return v;
        const n = museumRooms[v.room].diplomas.length;
        return { ...v, i: (v.i + step + n) % n };
      }),
    [],
  );

  return (
    <div className="relative min-h-dvh text-white">
      <Backdrop active={active} />
      <TopBar active={active} onJump={jump} />
      <main className="relative">
        <Intro onJump={jump} />
        {museumRooms.map((r, i) => (
          <Room key={r.season} room={r} index={i} reduce={reduce} onOpen={(k) => setViewer({ room: i, i: k })} />
        ))}
        <Outro index={museumRooms.length} />
      </main>
      <Viewer at={viewer} onClose={() => setViewer(null)} onMove={move} />
    </div>
  );
}
