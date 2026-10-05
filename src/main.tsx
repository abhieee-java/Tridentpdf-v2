import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import App from './App.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { setupGlobalInternalErrorTracking } from './utils/internalErrorTracker.ts';
import { InternalErrorBoundary } from './components/InternalErrorBoundary.tsx';
import './index.css';

// Initialize global automated internal error telemetry (silently emails ad4064773@gmail.com on engine crashes)
setupGlobalInternalErrorTracking();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <InternalErrorBoundary toolName="root_application">
      <ThemeProvider>
        <AuthProvider>
          <App />
          <Analytics />
        </AuthProvider>
      </ThemeProvider>
    </InternalErrorBoundary>
  </StrictMode>,
);

