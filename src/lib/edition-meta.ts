// Datos que se deducen de la edición: número (2025/26 fue la cuarta), número romano, ordinal…

/** 2022/23 fue la primera edición. */
const FIRST_YEAR = 2022;

/** "2026-27" -> 5 */
export function editionNumber(slug: string | null | undefined): number | null {
  const y = Number(slug?.match(/^(\d{4})/)?.[1]);
  return y ? y - FIRST_YEAR + 1 : null;
}

/** Año de la gala: "2026-27" -> 2027 */
export function galaYear(slug: string | null | undefined): number | null {
  const y = Number(slug?.match(/^(\d{4})/)?.[1]);
  return y ? y + 1 : null;
}

/** "2026-27" -> "2026/27" */
export function seasonLabel(slug: string | null | undefined) {
  return slug?.replace('-', '/') ?? '';
}

export function roman(n: number) {
  const map: [number, string][] = [
    [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ];
  let out = '';
  for (const [v, s] of map) while (n >= v) { out += s; n -= v; }
  return out;
}

const ORDINALS = ['', 'primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta', 'séptima', 'octava', 'novena', 'décima', 'undécima', 'duodécima'];
/** 5 -> "quinta" (edición) */
export function ordinal(n: number | null) {
  return (n && ORDINALS[n]) || `${n}ª`;
}

/** El número romano detrás del logo empieza a salir en la quinta edición. */
export function logoNumeral(slug: string | null | undefined): string | null {
  const n = editionNumber(slug);
  return n && n >= 5 ? roman(n) : null;
}
