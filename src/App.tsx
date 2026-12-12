import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { EditionProvider } from './lib/edition';
import Home from './pages/home/Home';
import Spinner from './components/Spinner';
import { LightboxProvider } from './components/Lightbox';

const VotePage = lazy(() => import('./pages/vote/VotePage'));
const TiebreakPage = lazy(() => import('./pages/vote/TiebreakPage'));
const Game = lazy(() => import('./pages/Game'));
const Museum = lazy(() => import('./pages/Museum'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Admin = lazy(() => import('./pages/admin/Admin'));

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0 });
    }
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <EditionProvider>
      <LightboxProvider>
      <ScrollToTop />
      <Suspense fallback={<Spinner fullscreen />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/votar" element={<VotePage />} />
          <Route path="/desempate" element={<TiebreakPage />} />
          <Route path="/juego" element={<Game />} />
          <Route path="/museo" element={<Museum />} />
          <Route path="/admin/*" element={<Admin />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      </LightboxProvider>
    </EditionProvider>
  );
}
