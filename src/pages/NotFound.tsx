import { Link } from 'react-router-dom';
import { motion } from 'motion/react';

export default function NotFound() {
  return (
    <div className="lattice grid min-h-dvh place-items-center bg-brand px-6 text-center">
      <div>
        <motion.p className="text-[28vw] leading-none font-black opacity-20 sm:text-[200px]" animate={{ rotate: [0, -3, 3, 0] }} transition={{ duration: 4, repeat: Infinity }}>
          404
        </motion.p>
        <h1 className="-mt-6 text-3xl font-extrabold">Aquí no hay nada, amigo…</h1>
        <p className="mt-3 text-white/70">Esta página no existe (o ya no existe: la web antigua tenía como 40).</p>
        <Link to="/" className="btn-primary mt-8">
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
