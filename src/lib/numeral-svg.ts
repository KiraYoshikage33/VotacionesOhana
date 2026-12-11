// Letras romanas (I, V, X, L) dibujadas como contorno grueso, para ponerlas detrás del logo.
// Se usa en la web, en la presentación de la gala y en los diplomas, así que devuelve SVG en texto.

const GAP = 8;
const LETTERS: Record<string, { w: number; d: string }> = {
  I: { w: 30, d: 'M0 4H30V96H0Z' },
  V: { w: 100, d: 'M2 4H31L50 64L69 4H98L64 96H36Z' },
  X: { w: 100, d: 'M2 4H32L50 33L68 4H98L66 50L98 96H68L50 67L32 96H2L34 50Z' },
  L: { w: 76, d: 'M0 4H30V70H76V96H0Z' },
};

/** Trazado y anchura total del número romano (alto 100). */
export function numeralPath(numeral: string) {
  let x = 0;
  const parts: string[] = [];
  for (const ch of numeral.toUpperCase()) {
    const l = LETTERS[ch];
    if (!l) continue;
    parts.push(`<path pathLength="1" transform="translate(${x} 0)" d="${l.d}"/>`);
    x += l.w + GAP;
  }
  return { paths: parts.join(''), width: Math.max(0, x - GAP) };
}

/** <svg> con el contorno del número; stroke en unidades del alto 100. */
export function numeralSvg(numeral: string, { stroke = 5, color = '#fff', opacity = 1, className = '', style = '' } = {}) {
  const { paths, width } = numeralPath(numeral);
  const pad = stroke;
  return `<svg class="${className}" style="${style}" viewBox="${-pad} ${-pad} ${width + pad * 2} ${100 + pad * 2}" fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="${stroke}" stroke-linejoin="miter" aria-hidden="true">${paths}</svg>`;
}
