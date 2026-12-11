/** Logo de los premios. Cambia el `?v=` si se cambia la imagen: /media se guarda 30 días en caché. */
export const LOGO_URL = '/media/OhanaLogo.webp?v=2';

/**
 * Dónde va el centro de la V detrás del logo, en píxeles de la imagen del logo (553 de ancho).
 * El logo no es simétrico del todo: el trofeo cae en 274 y el triángulo con su base en 278-279,
 * así que la V se centra en el triángulo, que es con lo que se compara a la vista.
 * Para moverla: +1 la lleva a la derecha unos 0,5-1 px en pantalla (según lo grande que salga el logo).
 */
export const LOGO_AXIS_PX = 278.5;
export const LOGO_AXIS = `${((LOGO_AXIS_PX / 553) * 100).toFixed(3)}%`;
