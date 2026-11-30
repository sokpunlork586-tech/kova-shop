# Infrastructure & Application Alerting Policy

## 1. Sentry Alert Rules

| Rule Name | Target Project | Condition | Notification |
|---|---|---|---|
| Payment Webhook / Checkout 5xx | `kova-api` | Any unhandled exception in `/api/checkout` or `/api/payments/*` | Immediate Slack + Email |
| Auth Refresh / Database Error Spike | `kova-api` | `>= 5` events in 5 minutes | Immediate Email |
| Storefront Render Crash | `kova-storefront` | New issue from `ErrorBoundary` | Slack + Email |
| Admin Dashboard API 5xx | `kova-admin` | `>= 3` 5xx failures in 5 minutes | Email |

## 2. Render Infrastructure Alerts

- **CPU Usage**: Warn at `> 75%` sustained for 10 minutes; Critical at `> 90%`.
- **Memory Usage**: Warn at `> 80%` of instance RAM; Critical at `> 92%` (indicates potential OOM kill).
- **Restart Loop**: Alert if container restarts `>= 2` times in 15 minutes.
- **Logs Inspection**: Stream structured `uvicorn` and FastAPI logs in **Render Dashboard -> Logs** (`%(asctime)s %(levelname)s [%(name)s] %(message)s`).

## 3. Supabase Database Alerts

- **Connection Pool Saturation**: Monitor active client connections in **Supabase Dashboard -> Database -> Pooler** (Session Pooler port `5432`, SQLAlchemy `DB_POOL_SIZE=5`, `DB_MAX_OVERFLOW=10`).
- **Slow Queries**: Inspect **Supabase -> Reports -> Database** and `pg_stat_statements` weekly for queries exceeding `200ms`.
- **Disk / Storage Quota**: Alert at `>= 80%` database storage utilization.
