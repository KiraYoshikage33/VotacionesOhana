// Salas del Museo: una por edición, con su color, la fecha de la gala y sus diplomas.
// Los diplomas se preparan con `node scripts/museum-diplomas.mjs` (lee la biblioteca de OhanaLib).
import diplomas from './museum-diplomas.json';
import { mvpWinners } from './site';

export interface MuseumDiploma {
  n: number;
  category: string;
  /** imagen mediana (exposición) y grande (detalle) */
  src: string;
  full: string;
}

export interface MuseumRoom {
  season: string; // 2022-23
  label: string; // 2022/23
  short: string; // 22/23
  ordinal: string;
  roman: string;
  color: string;
  galaDate: string;
  mvp?: string;
  ratio: number;
  diplomas: MuseumDiploma[];
}

const META: Record<string, { ordinal: string; roman: string; color: string; galaDate: string }> = {
  '2022-23': { ordinal: 'Primera', roman: 'I', color: '#0d5aa0', galaDate: '8 de abril de 2023' },
  '2023-24': { ordinal: 'Segunda', roman: 'II', color: '#a8141a', galaDate: '30 de marzo de 2024' },
  '2024-25': { ordinal: 'Tercera', roman: 'III', color: '#14866a', galaDate: '15 de marzo de 2025' },
  '2025-26': { ordinal: 'Cuarta', roman: 'IV', color: '#6d0ba5', galaDate: '4 de abril de 2026' },
};

const data = diplomas as Record<string, { ratio: number; items: { n: number; category: string }[] }>;

export const museumRooms: MuseumRoom[] = Object.keys(META)
  .filter((s) => data[s])
  .map((season) => {
    const [a, b] = season.split('-');
    const label = `${a}/${b}`;
    const nn = (n: number) => String(n).padStart(2, '0');
    return {
      season,
      label,
      short: `${a.slice(2)}/${b}`,
      ...META[season],
      mvp: mvpWinners.find((w) => w.edition === label)?.name,
      ratio: data[season].ratio,
      diplomas: data[season].items.map((d) => ({
        ...d,
        src: `museo/${season}/${nn(d.n)}-s.webp`,
        full: `museo/${season}/${nn(d.n)}.webp`,
      })),
    };
  });

export const museumTotal = museumRooms.reduce((s, r) => s + r.diplomas.length, 0);
