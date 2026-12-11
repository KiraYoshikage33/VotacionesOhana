import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/index.css';
import App from './App';
import { restoreTheme } from './lib/theme';
import { registerServiceWorker } from './lib/push';

restoreTheme();
registerServiceWorker();

// Si se publica una versión nueva con la página abierta, los trozos antiguos ya no existen:
// se recarga una vez para coger los nuevos en lugar de quedarse en blanco.
window.addEventListener('vite:preloadError', (e) => {
  const last = Number(sessionStorage.getItem('ohana:reloaded') ?? 0);
  if (Date.now() - last < 10_000) return;
  e.preventDefault();
  sessionStorage.setItem('ohana:reloaded', String(Date.now()));
  location.reload();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
