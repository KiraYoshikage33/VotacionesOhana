// Contenido "fijo" de la web. Lo de cada año (categorías, nominados, votantes, color, fases)
// se gestiona desde el panel /admin, no desde aquí.

export const group = 'perdidit dies iterum';

/** Miembros del grupo (sección "Nominados a los premios" y juego de cartas). */
export const members = [
  { name: 'Eric', photo: 'Eric.webp', card: 'EricCarta.webp' },
  { name: 'Mario', photo: 'Mario.webp', card: 'MarioCarta.webp' },
  { name: 'Lorenzo', photo: 'Lorenzo.webp', card: 'LorenzoCarta.webp' },
  { name: 'GoldHugo', photo: 'Hugo.webp', card: 'HugoCarta.webp' },
  { name: 'Hugofriki', photo: 'Hugofriki.webp', card: 'HugofrikiCarta.webp' },
  { name: 'Aarón', photo: 'Aaron.webp', card: 'AaronCarta.webp' },
  { name: 'Sergio', photo: 'Sergio.webp', card: 'SergioCarta.webp' },
  { name: 'Diex', photo: 'Diex.webp', card: 'DiexCarta.webp' },
  { name: 'Alfonso', photo: 'Alfonso.webp', card: 'AlfonsoCarta.webp' },
  { name: 'Ángel', photo: 'Angel.webp', card: 'AngelCarta.webp' },
];

/** Ganadores del MVP (el trofeo Ohana). Deja photo/prize vacíos para mostrar el "?" */
export const mvpWinners: { edition: string; name?: string; photo?: string; prize?: string }[] = [
  { edition: '2022/23', name: 'GoldHugo', photo: 'Hugo.webp', prize: 'HugoPremio.webp' },
  { edition: '2023/24', name: 'Hugofriki', photo: 'Hugofriki.webp', prize: 'HugofrikiPremio.webp' },
  { edition: '2024/25', name: 'Lorenzo', photo: 'Lorenzo.webp', prize: 'LorenzoPremio.webp' },
  { edition: '2025/26' },
];

/** Última gala celebrada: diplomas y vídeos. */
export const lastGala = {
  edition: '2024/25',
  awards: 16,
  diplomas: Array.from({ length: 16 }, (_, i) => `2025-Dip${i + 1}.webp`),
  trailer: 'https://www.youtube.com/watch?v=2JXe9kXEb9M',
  fullGala: 'https://www.youtube.com/watch?v=qv-wNJPjNd4',
};

/** Clips de la sección "¿Qué son?" (eran GIFs; ahora vídeos en bucle mucho más ligeros). */
export const aboutClips = ['GifPes', 'GifMvp', 'GifHugo', 'GifSergio', 'GifSmackdown'];

export const socials = {
  instagram: 'https://www.instagram.com/premiosohana/',
  youtube: 'https://www.youtube.com/@PremiosOHANA',
  email: 'premiosohana@gmail.com',
};

/** El enlace "sorpresa" de siempre del pie de página 😉 */
export const easterEgg = 'https://youtu.be/ajMfkXc51hc';
