import { useReducedMotion, useScroll } from 'motion/react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';

const Scene = lazy(() => import('./Trophy3DScene'));

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * Trofeo en 3D que gira una vuelta completa con el scroll.
 * Mientras carga (o si el dispositivo no puede con 3D) se ve la imagen de siempre.
 */
export default function Trophy3D() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  // Una vuelta completa desde que asoma por abajo hasta que sale por arriba; de frente en el centro
  const { scrollYProgress: progress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const can3d = !reduce && !failed && typeof window !== 'undefined' && webglAvailable();

  // Empieza a descargar el 3D cuando la sección está cerca
  useEffect(() => {
    if (!can3d || near) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '900px 0px' });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, [can3d, near]);

  return (
    <div ref={ref} className="relative mx-auto mt-12 aspect-[5/9] w-[min(68vw,300px)]" aria-label="Trofeo Ohana" role="img">
      {/* Sombra en el suelo */}
      <div className="absolute right-[12%] bottom-[1%] left-[12%] h-[6%] rounded-[50%] bg-black/45 blur-xl" aria-hidden="true" />
      <img
        src="/media/OhanaTrofeo.webp"
        alt=""
        loading="lazy"
        className={`absolute inset-0 m-auto h-[94%] object-contain transition-opacity duration-700 ${ready ? 'opacity-0' : 'opacity-100'}`}
      />
      {can3d && near && (
        <Suspense fallback={null}>
          <div className={`absolute inset-0 transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`}>
            <Scene progress={progress} onReady={() => setReady(true)} onError={() => setFailed(true)} />
          </div>
        </Suspense>
      )}
    </div>
  );
}
