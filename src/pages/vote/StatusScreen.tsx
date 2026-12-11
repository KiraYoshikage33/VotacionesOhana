import { Link } from 'react-router-dom';
import BrandLogo from '../../components/BrandLogo';
import Countdown from '../../components/Countdown';
import { useEdition } from '../../lib/edition';
import type { PublicEdition } from '../../lib/types';
import { Panel } from './VoteShell';

export default function StatusScreen({ edition }: { edition: PublicEdition | null }) {
  const { reload } = useEdition();
  let title = 'Demasiado pronto amigo…';
  let text = 'La votación aún no está disponible. Activa los avisos con la campana de la página principal y te avisamos en cuanto se abra. Mientras tanto, puedes jugar a algo para matar la espera.';
  if (!edition) {
    title = 'Sin edición activa';
    text = 'Ahora mismo no hay ninguna edición en marcha. ¡Vuelve pronto!';
  } else if (edition.phase === 'entre_fases') {
    title = 'Fase 1 terminada';
    text =
      edition.open_tiebreaks > 0
        ? 'Estamos con el recuento y hay algún empate que resolver. ¡Tu voto en el desempate cuenta!'
        : 'Estamos haciendo el recuento. La fase final se abrirá muy pronto: activa los avisos con la campana de la página principal para enterarte.';
  } else if (edition.phase === 'finalizada') {
    title = 'Fin de la votación';
    text = '¡Gracias por participar! Los ganadores se desvelarán en la gala. Permanece atento.';
  }

  return (
    <Panel className="text-center">
      <BrandLogo className="mx-auto mb-6 w-44" />
      <h1 className="text-3xl font-extrabold uppercase sm:text-4xl">{title}</h1>
      <p className="mx-auto mt-4 max-w-md text-white/80">{text}</p>
      {edition?.phase === 'cerrada' && edition.opens_at && new Date(edition.opens_at) > new Date() && (
        <div className="mt-8">
          <Countdown to={edition.opens_at} onDone={reload} />
        </div>
      )}
      <div className="mt-8 flex flex-col items-center gap-3">
        {edition?.phase === 'entre_fases' && edition.open_tiebreaks > 0 && (
          <Link to="/desempate" className="btn-primary w-full max-w-xs py-4 text-lg">
            ⚖️ Votar desempates
          </Link>
        )}
        <Link to="/juego" className={`${edition?.open_tiebreaks ? 'btn-ghost border border-white/25' : 'btn-primary'} w-full max-w-xs py-4 text-lg`}>
          🃏 Jugar
        </Link>
        <Link to="/" className="btn-ghost w-full max-w-xs">
          Volver a la página principal
        </Link>
      </div>
    </Panel>
  );
}
