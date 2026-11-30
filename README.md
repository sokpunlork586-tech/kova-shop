# KOVA — Minimalist Apparel & Everyday Objects E-Commerce Platform

Production-ready full-stack e-commerce platform with a React storefront, RBAC-protected admin dashboard, Python FastAPI backend, ABA PayWay / KHQR / COD payment orchestration, and Supabase PostgreSQL persistence.

---

## 1. System Architecture

```text
                ┌──────────────────────────────────────┐
                │   Cloudflare (DNS, TLS, WAF, Limits) │
                └──────────┬────────────────┬──────────┘
                           │                │
         ┌─────────────────▼──┐          ┌──▼──────────────────┐
         │ Vercel: Storefront │          │ Vercel: Admin Portal│
         │ (frontend/, :3000) │          │(admin-dashboard/,3001)
         └─────────────────┬──┘          └──┬──────────────────┘
                           │   HTTPS REST   │ (JWT + HttpOnly Cookies + CSRF)
                           └───────┬────────┘
                                   ▼
                     ┌───────────────────────────┐
                     │ Render: FastAPI (Docker)  │
                     │ (backend/, Port 8000)     │
                     │ /health · /health/ready   │
                     └──────┬─────────────┬──────┘
                            │             │
              SSL Pooler    ▼             ▼  Signed HTTPS + HMAC-SHA512
              ┌──────────────────┐   ┌───────────────────────────┐
              │ Supabase Postgres│   │ ABA PayWay / KHQR Gateway │
              │ (16 RLS Tables)  │   │ (+ Sandbox Simulator)     │
              └──────────────────┘   └───────────────────────────┘
```

---

## 2. Technology Stack

| Layer | Technologies |
|---|---|
| **Customer Storefront** (`frontend/`) | React 19, TypeScript, Vite 8, Tailwind CSS 4, Lucide React, Motion, Sentry React |
| **Admin Dashboard** (`admin-dashboard/`) | React 19, TypeScript 5.8, Vite 8, Tailwind CSS 4, Recharts 3, Lucide React, Sentry React |
| **Backend API** (`backend/`) | Python 3.13, FastAPI, Uvicorn, SQLAlchemy 2, Pydantic 2, PyJWT, bcrypt, httpx, Sentry SDK |
| **Database** | Supabase PostgreSQL 17 (Session Pooler SSL + Row Level Security + SQL Migrations) |
| **Payments** | ABA PayWay (`purchase`, `check-transaction-2`, `X-PayWay-HMAC-SHA512`), Dynamic KHQR, Cash on Delivery |
| **DevOps & Cloud** | Docker, Docker Compose, GitHub Actions CI/CD, Vercel, Render, Cloudflare, UptimeRobot, Terraform |

---

## 3. Local Development Setup

### Backend (`backend/`)
```bash
cd backend
cp .env.example .env
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --reload-dir app --host 127.0.0.1 --port 8000
```

### Customer Storefront (`frontend/`)
```bash
cd frontend
cp .env.example .env.local
npm ci
npm run dev
```
Runs at `http://localhost:3000`.

### Admin Dashboard (`admin-dashboard/`)
```bash
cd admin-dashboard
cp .env.example .env.local
npm ci
npm run dev
```
Runs at `http://localhost:3001`.

### Run Automated Tests & Checks
```bash
# Backend pytest suite
cd backend
python -m pytest -v

# Frontend type-check & production build
cd frontend
npm run lint
npm run build

# Admin Dashboard type-check & production build
cd admin-dashboard
npm run lint
npm run build
```

---

## 4. Docker Setup

Build and start all three services (`backend`, `frontend`, `admin-dashboard`) connected to Supabase PostgreSQL (or SQLite fallback when `DATABASE_URL` is omitted):

```bash
docker compose up --build -d
```

Service URLs:
- **Customer Storefront (Nginx)**: `http://localhost:3000`
- **Admin Dashboard (Nginx)**: `http://localhost:3001`
- **FastAPI Backend**: `http://localhost:8000` (`GET /health`, `GET /health/ready`)

Stop containers:
```bash
docker compose down
```

Individual production image builds:
```bash
docker build -t kova-backend ./backend
docker build -t kova-frontend --build-arg VITE_API_BASE_URL=http://localhost:8000 ./frontend
docker build -t kova-admin --build-arg VITE_API_BASE_URL=http://localhost:8000 ./admin-dashboard
```

---

## 5. Environment Configuration

Copy the tracked `.env.example` templates and never commit `.env` or `.env.local` files:
- [`backend/.env.example`](backend/.env.example) — `DATABASE_URL`, `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS`, `COOKIE_SECURE`, `COOKIE_SAMESITE`, `SENTRY_DSN`, `ABA_PAYWAY_*`, `FRONTEND_BASE_URL`, `ADMIN_BASE_URL`, `CORS_ORIGINS`.
- [`frontend/.env.example`](frontend/.env.example) — `VITE_API_BASE_URL`, `VITE_SENTRY_DSN`, `VITE_APP_ENV`, `VITE_APP_RELEASE`.
- [`admin-dashboard/.env.example`](admin-dashboard/.env.example) — `VITE_API_BASE_URL`, `VITE_STOREFRONT_URL`, `VITE_SENTRY_DSN`, `VITE_APP_ENV`, `VITE_APP_RELEASE`.

> Only public `VITE_*` variables are exposed to client Vite bundles. Database credentials, `JWT_SECRET_KEY`, and ABA PayWay secrets stay strictly on the FastAPI server.

---

## 6. CI/CD Workflow (GitHub Actions)

Workflows in `.github/workflows/`:
- [`ci.yml`](.github/workflows/ci.yml) — Runs on every PR and push to `main`: Python import check + `pytest` + `pip-audit`, `frontend` & `admin-dashboard` `npm ci` + `tsc --noEmit` + `vite build`, and Docker image build verification for all 3 services.
- [`deploy-frontend.yml`](.github/workflows/deploy-frontend.yml) — Deploys `frontend/` to Vercel after `CI Pipeline` passes on `main` (or manual dispatch).
- [`deploy-admin.yml`](.github/workflows/deploy-admin.yml) — Deploys `admin-dashboard/` to Vercel after `CI Pipeline` passes on `main`.
- [`deploy-backend.yml`](.github/workflows/deploy-backend.yml) — Triggers the Render deploy hook after `CI Pipeline` passes on `main` and verifies `/health`.

Required GitHub Repository Secrets & Variables:
- Secrets: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_FRONTEND_PROJECT_ID`, `VERCEL_ADMIN_PROJECT_ID`, `RENDER_DEPLOY_HOOK_URL`, `VITE_FRONTEND_SENTRY_DSN`, `VITE_ADMIN_SENTRY_DSN`.
- Variables (`vars`): `VITE_API_BASE_URL`, `VITE_STOREFRONT_URL`, `API_HEALTH_URL`.

---

## 7. Cloud Deployment

- **Customer Storefront (Vercel)**: Create Vercel project with Root Directory `frontend`, framework `Vite`, `frontend/vercel.json` SPA fallback & security headers.
- **Admin Dashboard (Vercel)**: Create separate Vercel project with Root Directory `admin-dashboard`, framework `Vite`, `admin-dashboard/vercel.json`.
- **Backend API (Render)**: Deploy using [`render.yaml`](render.yaml) (`runtime: docker`, `rootDir: backend`, `healthCheckPath: /health`). Set `COOKIE_SECURE=true`, `COOKIE_SAMESITE=none` (or `lax` when under Cloudflare same-site subdomains), `EXPOSE_DEV_RESET_LINK=false`, and production `CORS_ORIGINS`.
- **Database (Supabase)**: Connect using the Supabase Session Pooler URI (`sslmode=require`). Migrations in `backend/migrations/` execute idempotently on backend startup.
- **Cloudflare & Terraform**: See [`infrastructure/cloudflare/security-and-dns.md`](infrastructure/cloudflare/security-and-dns.md) and [`infrastructure/terraform/README.md`](infrastructure/terraform/README.md).

---

## 8. Monitoring Setup

- **Error Tracking (Sentry)**: [`monitoring/sentry.md`](monitoring/sentry.md)
- **Uptime Checks (UptimeRobot)**: [`monitoring/uptime-monitoring.md`](monitoring/uptime-monitoring.md)
- **Health & Readiness Endpoints**: [`monitoring/health-checks.md`](monitoring/health-checks.md)
- **Alerting Policy**: [`monitoring/alerts.md`](monitoring/alerts.md)

---

## 9. Security Configuration

- HTTPS-only in production with Cloudflare `Full (strict)` TLS & HSTS.
- Strict `CORS_ORIGINS` allowlist on FastAPI.
- JWT access tokens (`15m`) + rotating refresh tokens in `HttpOnly` cookies (`COOKIE_SECURE=true`) with token-family replay detection and double-submit `X-CSRF-Token` validation.
- Bcrypt password hashing, sliding-window login rate limiter, account lockout, and invitation-only admin registration.
- Supabase Row Level Security (`RLS`) enabled on all `public` tables; private tables blocked from direct `anon`/`authenticated` Data API access.
- Non-root Docker execution (`appuser`) in `backend/Dockerfile` and `.gitignore` exclusion of all `.env*` secrets.

---

## 10. Database Backup & Recovery

See [`monitoring/backup-and-recovery.md`](monitoring/backup-and-recovery.md) for Supabase automated backups, PITR, `pg_dump` exports, forward-only migration safety, restoration checklists, and monthly restore drills.

---

## 11. Troubleshooting

- **`python-dotenv could not parse statement` warning**: Ensure non-comment lines in `.env` use `KEY=VALUE` format (prefix notes with `#`).
- **Admin login cookies not persisting across Vercel + Render**: Set `COOKIE_SECURE=true` and `COOKIE_SAMESITE=none` in Render, or map both `admin.yourdomain.com` and `api.yourdomain.com` under Cloudflare (`COOKIE_SAMESITE=lax`).
- **`/health/ready` returns `503`**: Verify Supabase Session Pooler host/port (`5432`), `sslmode=require`, and `DATABASE_URL` credentials in Render/`.env`.
- **Docker build shows stale API URL in frontend**: Pass `--build-arg VITE_API_BASE_URL=...` during `docker build` / `docker compose build`.
