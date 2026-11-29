from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config import get_settings
from .database import Base, SessionLocal, engine
from .migrations import apply_sql_migrations
from .routers import admin_router, auth_router, checkout_router, storefront_router
from .seed import seed_database


@asynccontextmanager
async def lifespan(_: FastAPI):
    if engine.dialect.name == "postgresql":
        apply_sql_migrations(engine)
    else:
        Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(auth_router)
    app.include_router(checkout_router)
    app.include_router(admin_router)
    app.include_router(storefront_router)

    @app.get("/health")
    def health() -> dict[str, object]:
        return {
            "status": "ok",
            "database_dialect": engine.dialect.name,
            "aba_payway_sandbox_mode": not settings.has_live_aba_credentials
            or settings.aba_payway_sandbox_simulation,
        }

    return app


app = create_app()
