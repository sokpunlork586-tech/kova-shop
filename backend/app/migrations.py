from pathlib import Path
from sqlalchemy import text
from sqlalchemy.engine import Engine

MIGRATIONS_DIR = Path(__file__).resolve().parents[1] / "migrations"


def apply_sql_migrations(engine: Engine) -> list[str]:
    """Apply pending SQL migrations idempotently on PostgreSQL databases."""
    if engine.dialect.name != "postgresql":
        return []

    if not MIGRATIONS_DIR.exists():
        return []

    applied_now: list[str] = []
    migration_files = sorted(MIGRATIONS_DIR.glob("*.sql"))

    with engine.begin() as conn:
        conn.execute(
            text(
                """
                CREATE TABLE IF NOT EXISTS public.schema_migrations (
                    version VARCHAR(120) PRIMARY KEY,
                    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                );
                """
            )
        )
        rows = conn.execute(text("SELECT version FROM public.schema_migrations")).fetchall()
        already_applied = {r[0] for r in rows}

    for sql_file in migration_files:
        if sql_file.name in already_applied:
            continue
        sql_content = sql_file.read_text(encoding="utf-8")
        raw_conn = engine.raw_connection()
        try:
            with raw_conn.cursor() as cursor:
                cursor.execute(sql_content)
            raw_conn.commit()
        except Exception:
            raw_conn.rollback()
            raise
        finally:
            raw_conn.close()

        with engine.begin() as conn:
            conn.execute(
                text(
                    "INSERT INTO public.schema_migrations (version) VALUES (:ver) ON CONFLICT DO NOTHING"
                ),
                {"ver": sql_file.name},
            )
        applied_now.append(sql_file.name)

    return applied_now
