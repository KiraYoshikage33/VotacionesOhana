import type { CategoryColor } from './types';

/** Estilo de las tarjetas según el color de la categoría (el "lila" sigue el color de la edición). */
export const CARD_STYLE: Record<CategoryColor, { bg: string; label: string; swatch: string }> = {
  lila: { bg: 'bg-brand-300', label: 'Tono de la edición', swatch: 'var(--brand-300)' },
  verde: { bg: 'bg-sage', label: 'Verde', swatch: '#77ae86' },
  dorado: { bg: 'bg-gradient-to-br from-[#f7d774] via-[#d9a634] to-[#a87412]', label: 'Dorado', swatch: '#d9a634' },
  gris: { bg: 'bg-charcoal', label: 'Gris', swatch: '#383838' },
};
