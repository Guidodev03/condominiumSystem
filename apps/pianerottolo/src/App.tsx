import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { useProfilo } from './lib/useProfilo';
import Entra from './pages/Entra';
import LoginStudio from './pages/LoginStudio';
import ImpostaPassword from './pages/ImpostaPassword';
import Benvenuto from './pages/Benvenuto';
import Privacy from './pages/Privacy';
import HomeResidente from './pages/residente/Home';

// Chunk separato: il CSS e il font dello studio non arrivano mai sul telefono di un residente.
const LayoutStudio = lazy(() => import('./pages/studio/LayoutStudio'));
// Stesso chunk del layout: così resta fuori anche dalla cache iniziale della PWA (vite.config.ts).
const Panoramica = lazy(() => import('./pages/studio/LayoutStudio').then((m) => ({ default: m.Panoramica })));
const Segnalazioni = lazy(() => import('./pages/studio/LayoutStudio').then((m) => ({ default: m.Segnalazioni })));
const DocumentiStudio = lazy(() => import('./pages/studio/LayoutStudio').then((m) => ({ default: m.DocumentiStudio })));
const Residenti = lazy(() => import('./pages/studio/LayoutStudio').then((m) => ({ default: m.Residenti })));
const Richieste = lazy(() => import('./pages/studio/LayoutStudio').then((m) => ({ default: m.Richieste })));
const PaginaPubblica = lazy(() => import('./pages/studio/LayoutStudio').then((m) => ({ default: m.PaginaPubblica })));
const Dipendenti = lazy(() => import('./pages/studio/LayoutStudio').then((m) => ({ default: m.Dipendenti })));

export default function App() {
  const { profilo, caricamento } = useProfilo();
  if (caricamento) return <main aria-busy="true"><p>Un momento…</p></main>;

  const staff = profilo?.ruolo === 'dipendente' || profilo?.ruolo === 'titolare';

  return (
    <Routes>
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/entra" element={<Entra />} />
      <Route path="/studio/login" element={staff ? <Navigate to="/studio" replace /> : <LoginStudio />} />
      {/* Fuori dalla cornice dello studio: chi arriva dal link dell'email è già dentro, ma deve restare qui. */}
      <Route path="/studio/password" element={<ImpostaPassword profilo={profilo} />} />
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
        <Route index element={<Navigate to="panoramica" replace />} />
        <Route
          path="panoramica"
          element={
            <Suspense fallback={<p role="status">Un momento…</p>}>
              <Panoramica />
            </Suspense>
          }
        />
        <Route
          path="segnalazioni"
          element={
            <Suspense fallback={<p role="status">Un momento…</p>}>
              <Segnalazioni />
            </Suspense>
          }
        />
        <Route
          path="documenti"
          element={
            <Suspense fallback={<p role="status">Un momento…</p>}>
              <DocumentiStudio />
            </Suspense>
          }
        />
        <Route
          path="residenti"
          element={
            <Suspense fallback={<p role="status">Un momento…</p>}>
              <Residenti titolare={profilo?.ruolo === 'titolare'} />
            </Suspense>
          }
        />
        <Route
          path="richieste"
          element={
            <Suspense fallback={<p role="status">Un momento…</p>}>
              <Richieste />
            </Suspense>
          }
        />
        {/* Il menu la mostra solo al titolare; chi scrive l'indirizzo a mano torna alla panoramica. */}
        <Route
          path="pagina-pubblica"
          element={
            profilo?.ruolo === 'titolare' ? (
              <Suspense fallback={<p role="status">Un momento…</p>}>
                <PaginaPubblica />
              </Suspense>
            ) : (
              <Navigate to="/studio/panoramica" replace />
            )
          }
        />
        {/* Come la pagina pubblica: solo il titolare. Il database lo controlla comunque (elenco_staff). */}
        <Route
          path="dipendenti"
          element={
            profilo?.ruolo === 'titolare' ? (
              <Suspense fallback={<p role="status">Un momento…</p>}>
                <Dipendenti />
              </Suspense>
            ) : (
              <Navigate to="/studio/panoramica" replace />
            )
          }
        />
        <Route path="*" element={<Navigate to="/studio/panoramica" replace />} />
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
