import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import * as Sentry from '@sentry/react';
import App from './App';
import { initSentry } from './lib/sentry';
import { SessionProvider } from './session/session';

initSentry();

async function bootstrap(): Promise<void> {
  // MSW is a dev/test tool only. `import.meta.env.DEV` is a build-time constant,
  // so a production build drops this branch and never bundles `msw` or the
  // handlers. In dev, `startMocks` still honours VITE_USE_MOCKS (0 = real API).
  if (import.meta.env.DEV) {
    const { startMocks } = await import('./mocks/start');
    await startMocks();
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Sentry.ErrorBoundary fallback={<p>Something went wrong.</p>}>
        <BrowserRouter>
          <SessionProvider>
            <App />
          </SessionProvider>
        </BrowserRouter>
      </Sentry.ErrorBoundary>
    </StrictMode>,
  );
}

void bootstrap();
