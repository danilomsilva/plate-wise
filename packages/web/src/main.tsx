import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import * as Sentry from '@sentry/react';
import App from './App';
import { initSentry } from './lib/sentry';
import { startMocks } from './mocks/start';
import { SessionProvider } from './session/session';

initSentry();

void startMocks().then(() => {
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
});
