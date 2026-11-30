import * as Sentry from '@sentry/react';

const REDACTED_KEYS = [
  'password',
  'token',
  'secret',
  'authorization',
  'cookie',
  'csrf',
  'email',
  'phone',
  'address',
];

function scrubObject(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(scrubObject);
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      const lower = key.toLowerCase();
      if (REDACTED_KEYS.some((sensitive) => lower.includes(sensitive))) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = scrubObject(val);
      }
    }
    return out;
  }
  return value;
}

let initialized = false;

export function initAdminSentry(): void {
  if (initialized) return;
  const dsn = (import.meta.env.VITE_SENTRY_DSN as string | undefined)?.trim();
  if (!dsn) return;

  initialized = true;
  Sentry.init({
    dsn,
    environment:
      (import.meta.env.VITE_APP_ENV as string | undefined)?.trim() || import.meta.env.MODE,
    release:
      (import.meta.env.VITE_APP_RELEASE as string | undefined)?.trim() || 'kova-admin@1.0.0',
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: 0.1,
    beforeSend(event) {
      if (event.request?.headers) {
        delete event.request.headers.Authorization;
        delete event.request.headers.Cookie;
        delete event.request.headers['X-CSRF-Token'];
      }
      if (event.extra) {
        event.extra = scrubObject(event.extra) as Record<string, unknown>;
      }
      return event;
    },
  });
}

export function captureAdminError(error: unknown, context?: Record<string, unknown>): void {
  if (!initialized) return;
  Sentry.captureException(error, {
    extra: context ? (scrubObject(context) as Record<string, unknown>) : undefined,
  });
}
