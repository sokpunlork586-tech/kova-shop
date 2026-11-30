# Health & Readiness Endpoints

The FastAPI service (`backend/app/main.py`) exposes two unauthenticated monitoring endpoints that intentionally disclose zero secrets, database credentials, or customer records.

## 1. Liveness Probe: `GET /health`

- **Purpose**: Fast process check used by Docker `HEALTHCHECK`, Render `healthCheckPath`, GitHub Actions CD verification, and UptimeRobot.
- **Success (`200 OK`)**:
  ```json
  {
    "status": "healthy",
    "service": "kova-api"
  }
  ```

## 2. Readiness Probe: `GET /health/ready`

- **Purpose**: Verifies active SQLAlchemy database connectivity (`SELECT 1`) to Supabase PostgreSQL before routing live traffic or declaring migrations ready.
- **Success (`200 OK`)**:
  ```json
  {
    "status": "ready",
    "service": "kova-api"
  }
  ```
- **Failure (`503 Service Unavailable`)**:
  ```json
  {
    "status": "unavailable",
    "service": "kova-api"
  }
  ```

## Verification Command

```bash
curl -fsS http://127.0.0.1:8000/health
curl -fsS http://127.0.0.1:8000/health/ready
```
