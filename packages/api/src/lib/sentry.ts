import * as Sentry from '@sentry/node';

/**
 * Initialises Sentry for `api`, tagged with `APP_ENV`. A blank `SENTRY_DSN`
 * disables it (local default). Meal text and profile fields are never attached
 * to events — see docs/14-security-privacy.md.
 */
export function initSentry(): void {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) {
    console.info('[platewise] Sentry disabled (no DSN)');
    return;
  }
  Sentry.init({
    dsn,
    environment: process.env.APP_ENV ?? 'dev',
    tracesSampleRate: 0,
    sendDefaultPii: false,
  });
  if (process.env.APP_ENV === 'dev') {
    Sentry.captureMessage('[platewise] Sentry init OK', 'info');
  }
}
