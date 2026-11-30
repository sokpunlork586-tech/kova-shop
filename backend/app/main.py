from contextlib import asynccontextmanager
from fastapi import FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from .config import get_settings
from .database import Base, SessionLocal, engine
from .migrations import apply_sql_migrations
from .monitoring import init_backend_monitoring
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
    init_backend_monitoring(settings)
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
    def health() -> dict[str, str]:
        return {
            "status": "healthy",
            "service": "kova-api",
        }

    @app.get("/health/ready")
    def readiness() -> JSONResponse:
        try:
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return JSONResponse(
                status_code=status.HTTP_200_OK,
                content={"status": "ready", "service": "kova-api"},
            )
        except Exception:
            return JSONResponse(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                content={"status": "unavailable", "service": "kova-api"},
            )

    return app


app = create_app()
