import * as Sentry from '@sentry/react';

export function initSentry(): void {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) {
    console.info('[platewise] Sentry disabled (no DSN)');
    return;
  }
  Sentry.init({
    dsn,
    environment: import.meta.env.VITE_APP_ENV ?? import.meta.env.MODE,
    tracesSampleRate: 0,
  });
  if (import.meta.env.DEV) {
    Sentry.captureMessage('[platewise] Sentry init OK', 'info');
  }
}
