# Supabase Database Backup, Migration & Disaster Recovery

> **Safety Rule:** Never run `DROP SCHEMA`, `TRUNCATE`, or `supabase db reset` against production. Always verify backups before applying destructive schema changes.

## 1. Automated Backups (Supabase)

- **Daily Automated Snapshots**: Enabled by default on Supabase Pro+ (`Database -> Backups -> Scheduled Backups`, retained per plan tier).
- **Point-in-Time Recovery (PITR)**: Recommended for production e-commerce workloads (`Database -> Backups -> Point in Time`), allowing rollback to any second prior to accidental data mutation or faulty migration.
- **Logical Offsite Export (Supplemental / Free-Tier Safety)**:
  ```bash
  pg_dump --format=custom --no-owner --no-privileges \
    "postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres?sslmode=require" \
    -f "kova_backup_$(date +%Y%m%d_%H%M%S).dump"
  ```
  Store encrypted `.dump` archives in secure offline/object storage (never inside the Git repository).

## 2. Migration History & Rollback Strategy

- Migrations live in `backend/migrations/` (`001_initial_kova_schema.sql` .. `004_payment_methods.sql`) and are applied sequentially by `backend/app/migrations.py`, recorded in `public.schema_migrations`.
- **Forward-Only Additive Policy**: Prefer additive changes (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN ... NULL`, new indexes) rather than destructive column drops.
- **Rollback Steps**:
  1. Pause backend deployments in Render so no traffic writes incompatible schema shapes.
  2. For schema-only additions, author an explicit corrective forward migration (e.g., `005_revert_*.sql`) rather than manually deleting `schema_migrations` entries.
  3. For severe data corruption, trigger **Supabase PITR** or **Restore from Backup** into a staging/new Supabase project first, validate row counts, then swap `DATABASE_URL` or restore production.

## 3. Production Database Restoration Procedure

1. Put storefront/admin into maintenance or disable write operations on Render.
2. Restore snapshot in **Supabase Dashboard -> Database -> Backups** (or restore logical dump into a clean staging target first using `pg_restore --no-owner --no-privileges`).
3. Verify RLS policies across all `public` tables:
   ```sql
   SELECT tablename, rowsecurity
   FROM pg_tables
   WHERE schemaname = 'public'
   ORDER BY tablename;
   ```
   Confirm `rowsecurity = true` on every exposed table.
4. Verify `/health/ready` returns HTTP `200`, then smoke-test admin login, product listing, and checkout.

## 4. Backup Verification Cadence

- **Monthly Restore Drill**: Restore the latest snapshot/dump to an isolated staging project or local test Postgres container, run `python -m pytest -v`, and confirm order/payment/user integrity (`RTO < 1 hour`, `RPO <= 24h` daily snapshot or `<= 5m` with PITR).
