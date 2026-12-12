import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { setupGlobalInternalErrorTracking } from './utils/internalErrorTracker.ts';
import { InternalErrorBoundary } from './components/InternalErrorBoundary.tsx';
import { getGlassEngine, setGlassTempo } from '@/components/liquid-glass';
import './index.css';

// Handle Vite dynamic import chunk loading failures (stale deployment recovery)
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    console.warn('[TridentPDF Preload] Stale deployment chunk detected. Refreshing client...');
    const reloadKey = 'trident_vite_preload_reloaded';
    if (!sessionStorage.getItem(reloadKey)) {
      sessionStorage.setItem(reloadKey, 'true');
      window.location.reload();
    }
  });
}

// Initialize global automated internal error telemetry (silently emails ad4064773@gmail.com on engine crashes)
setupGlobalInternalErrorTracking();
setGlassTempo('quick');
// Pre-compile WebGL2 liquid-glass shaders before React mounts so Frame 1 renders glass immediately
getGlassEngine();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <InternalErrorBoundary toolName="root_application">
      <ThemeProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ThemeProvider>
    </InternalErrorBoundary>
  </StrictMode>,
);
