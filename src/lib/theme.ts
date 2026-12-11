/** Aplica el color de la edición a toda la web (cada edición tiene el suyo). */
export function applyTheme(color: string | null | undefined) {
  if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return;
  document.documentElement.style.setProperty('--brand', color);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  try {
    localStorage.setItem('ohana:theme', color);
  } catch {
    /* sin almacenamiento */
  }
}

/** Al arrancar, usa el último color conocido para que no haya parpadeo. */
export function restoreTheme() {
  try {
    applyTheme(localStorage.getItem('ohana:theme'));
  } catch {
    /* nada */
  }
}

export const THEME_PRESETS = [
  { name: 'Morado 25/26', color: '#6d0ba5' },
  { name: 'Verde 24/25', color: '#2f7d4f' },
  { name: 'Azul noche', color: '#1d3fa8' },
  { name: 'Granate', color: '#9b1c3a' },
  { name: 'Naranja', color: '#d0601a' },
  { name: 'Turquesa', color: '#0e8a8a' },
  { name: 'Rosa', color: '#c2187a' },
  { name: 'Negro', color: '#262626' },
];
