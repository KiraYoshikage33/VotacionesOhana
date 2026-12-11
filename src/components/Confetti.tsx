import { motion } from 'motion/react';
import { useMemo } from 'react';

const COLORS = ['#ffffff', '#f5c542', '#a9dcf0', 'var(--brand-300)', '#77ae86'];

export default function Confetti({ count = 90 }: { count?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        x: (Math.random() - 0.5) * 120,
        delay: Math.random() * 0.4,
        dur: 2.4 + Math.random() * 2,
        rotate: Math.random() * 720 - 360,
        color: COLORS[i % COLORS.length],
        w: 6 + Math.random() * 6,
        h: 8 + Math.random() * 10,
        drift: (Math.random() - 0.5) * 30,
      })),
    [count],
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden="true">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className="absolute top-[-5%] left-1/2 rounded-sm"
          style={{ width: p.w, height: p.h, background: p.color }}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
          animate={{ x: [`${p.x * 0.3}vw`, `${p.x * 0.5 + p.drift}vw`], y: ['10vh', '110vh'], rotate: p.rotate, opacity: [1, 1, 0] }}
          transition={{ duration: p.dur, delay: p.delay, ease: [0.2, 0.6, 0.4, 1] }}
        />
      ))}
    </div>
  );
}
