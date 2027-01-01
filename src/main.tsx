import { StrictMode, lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-sans-thai/400.css';
import '@fontsource/ibm-plex-sans-thai/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/600.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/800.css';
import '@fontsource/mali/400.css';
import '@fontsource/mali/600.css';
import './app.css';
import { resume } from './vault';
import { Login } from './screens/Login';

// Loaded only after the login, because the screens read the unlocked lessons as they load.
const App = lazy(() => import('./App').then((m) => ({ default: m.App })));

function Gate() {
  const [state, setState] = useState<'wait' | 'out' | 'in'>('wait');
  useEffect(() => { void resume().then((ok) => setState(ok ? 'in' : 'out')); }, []);
  if (state === 'out') return <Login onIn={() => setState('in')} />;
  return state === 'in' ? <Suspense fallback={null}><App /></Suspense> : null;
}

if (import.meta.env.PROD) void navigator.serviceWorker?.register('./sw.js').catch(() => {}); // without it the site still works online

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Gate />
  </StrictMode>,
);
