import { useEffect, useRef, useState } from 'react';
import { mediaUrl } from '../lib/media';

/** Vídeo mudo en bucle (sustituye a los GIF). Solo se descarga y reproduce cuando está en pantalla. */
export default function LoopVideo({ name, className = '', eager = false }: { name: string; className?: string; eager?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(eager);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          el.play().catch(() => {});
        } else {
          el.pause();
        }
      },
      { rootMargin: '200px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      className={className}
      poster={mediaUrl(`${name}.webp`)}
      src={visible ? mediaUrl(`${name}.mp4`) : undefined}
      muted
      loop
      playsInline
      autoPlay={eager}
      preload="none"
      aria-hidden="true"
    />
  );
}
