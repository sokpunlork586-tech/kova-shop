# Sentry Error & Performance Monitoring

KOVA uses separate Sentry DSNs across all three runtime surfaces while stripping credentials, cookies, tokens, and customer PII prior to transmission.

## 1. Configured Surfaces

| Application | Integration File | Env Variable | Release Default |
|---|---|---|---|
| Backend API (`backend/`) | `backend/app/monitoring.py` | `SENTRY_DSN` | `kova-api@1.0.0` |
| Customer Storefront (`frontend/`) | `frontend/src/lib/sentry.ts` | `VITE_SENTRY_DSN` | `kova-storefront@1.0.0` |
| Admin Dashboard (`admin-dashboard/`) | `admin-dashboard/src/lib/sentry.ts` | `VITE_SENTRY_DSN` | `kova-admin@1.0.0` |

## 2. Privacy & Scrubbing Guarantees

- Backend `sentry_sdk.init` sets `send_default_pii=False` and `before_send` recursively masks keys containing `password`, `secret`, `token`, `api_key`, `authorization`, `cookie`, `set-cookie`, `x-csrf-token`, `x-admin-key`, `x-payway-hmac-sha512`, and `database_url`.
- Storefront and Admin Dashboard strip `Authorization`, `Cookie`, `X-CSRF-Token`, and sensitive fields from `event.extra`.
- Payment API helpers only report unexpected network exceptions and `HTTP >= 500` errors with path/status metadata—never request bodies or customer addresses.

## 3. Sampling & Release Configuration

- Default traces sample rate: `0.1` (`10%` performance transactions in production; override via `SENTRY_TRACES_SAMPLE_RATE`).
- Override environment tags with `APP_ENV=production` (`backend`) and `VITE_APP_ENV=production` (`frontend` / `admin-dashboard`).
- Override release identifiers on CI builds with `APP_RELEASE` / `VITE_APP_RELEASE` (e.g., `kova-api@${GITHUB_SHA::7}`).
