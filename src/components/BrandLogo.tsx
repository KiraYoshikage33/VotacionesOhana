import { useEdition } from '../lib/edition';
import { logoNumeral } from '../lib/edition-meta';
import { numeralPath } from '../lib/numeral-svg';
import { LOGO_AXIS, LOGO_URL } from '../lib/brand';

/**
 * Logo de los premios. Desde la quinta edición lleva detrás el número romano de la edición
 * (V, VI…) en contorno blanco grueso, que se dibuja solo al aparecer.
 */
export default function BrandLogo({
  className = '',
  imgClassName = '',
  slug,
  alt = '',
  draw = true,
}: {
  className?: string;
  imgClassName?: string;
  /** edición a la que pertenece; por defecto la actual de la web */
  slug?: string | null;
  alt?: string;
  draw?: boolean;
}) {
  const { edition } = useEdition();
  // En desarrollo se puede probar otra edición con localStorage 'ohana:dev-slug' (p. ej. 2026-27)
  const devSlug = import.meta.env.DEV ? localStorage.getItem('ohana:dev-slug') : null;
  const numeral = logoNumeral(devSlug ?? (slug === undefined ? edition?.slug : slug));
  const p = numeral ? numeralPath(numeral) : null;
  const stroke = 5.5;
  return (
    <span className={`relative inline-block ${className}`}>
      {p && (
        <svg
          viewBox={`${-stroke} ${-stroke} ${p.width + stroke * 2} ${100 + stroke * 2}`}
          style={{ left: LOGO_AXIS }}
          className={`brand-numeral pointer-events-none absolute top-[-6%] h-[112%] -translate-x-1/2 overflow-visible ${draw ? 'brand-numeral-draw' : ''}`}
          fill="none"
          stroke="white"
          strokeWidth={stroke}
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: p.paths }}
        />
      )}
      <img src={LOGO_URL} alt={alt} className={`relative block w-full ${imgClassName}`} />
    </span>
  );
}
