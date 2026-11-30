import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { useProfilo } from './lib/useProfilo';
import Entra from './pages/Entra';
import LoginStudio from './pages/LoginStudio';
import Benvenuto from './pages/Benvenuto';
import HomeResidente from './pages/residente/Home';
import HomeStudio from './pages/studio/Home';

// Chunk separato: il CSS e il font dello studio non arrivano mai sul telefono di un residente.
const LayoutStudio = lazy(() => import('./pages/studio/LayoutStudio'));

export default function App() {
  const { profilo, caricamento } = useProfilo();
  if (caricamento) return <main aria-busy="true"><p>Un momento…</p></main>;

  const staff = profilo?.ruolo === 'dipendente' || profilo?.ruolo === 'titolare';

  return (
    <Routes>
      <Route path="/entra" element={<Entra />} />
      <Route path="/studio/login" element={staff ? <Navigate to="/studio" replace /> : <LoginStudio />} />
      <Route
        path="/studio"
        element={
          staff ? (
            <Suspense fallback={<main aria-busy="true"><p>Un momento…</p></main>}>
              <LayoutStudio profilo={profilo!} />
            </Suspense>
          ) : (
            <Navigate to="/studio/login" replace />
          )
        }
      >
        <Route path="*" element={<HomeStudio profilo={profilo!} />} />
      </Route>
      <Route
        path="/*"
        element={
          !profilo ? <Benvenuto /> : staff ? <Navigate to="/studio" replace /> : <HomeResidente profilo={profilo} />
        }
      />
    </Routes>
  );
}
