import { motion, useScroll, useTransform } from 'motion/react';
import { useRef } from 'react';

/**
 * Separador en "V" entre secciones (los triángulos de siempre): el color de arriba
 * se mete en pico dentro de la sección de abajo. La "V" se abre y cierra al hacer scroll.
 */
export default function Divider({ from, to }: { from: string; to: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const edge = useTransform(scrollYProgress, [0, 1], [5, 70]);
  const d = useTransform(edge, (e) => `M0,0 L100,0 L100,${e} L50,100 L0,${e} Z`);

  return (
    <div ref={ref} className="relative -my-px h-14 w-full sm:h-20 md:h-28" style={{ background: to }} aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <motion.path d={d} fill={from} />
      </svg>
    </div>
  );
}
