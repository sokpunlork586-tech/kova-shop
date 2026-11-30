from functools import lru_cache
from pathlib import Path
import secrets
from typing import Literal
from pydantic_settings import BaseSettings, SettingsConfigDict

_EPHEMERAL_DEV_JWT_SECRET = secrets.token_urlsafe(48)
_BACKEND_DIR = Path(__file__).resolve().parents[1]
_REPO_ROOT = _BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(_REPO_ROOT / ".env"), str(_BACKEND_DIR / ".env"), ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "KOVA Payment & Order API"
    app_env: str = "development"
    app_release: str = "kova-api@1.0.0"
    database_url: str = "sqlite:///./kova_payments.db"
    db_pool_size: int = 5
    db_max_overflow: int = 10

    # Observability & Error Tracking (Sentry)
    sentry_dsn: str = ""
    sentry_traces_sample_rate: float = 0.1

    # Optional Supabase metadata (server URL & publishable key)
    supabase_url: str = ""
    supabase_publishable_key: str = ""

    # ABA PayWay official configuration (keep secrets strictly server-side)
    aba_payway_merchant_id: str = ""
    aba_payway_api_key: str = ""
    aba_payway_base_url: str = "https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1"
    aba_payway_callback_secret: str = "sandbox_dev_webhook_secret_change_in_prod"
    aba_payway_sandbox_simulation: bool = True
    aba_payway_payment_ttl_minutes: int = 30

    # Storefront & Admin URLs
    frontend_base_url: str = "http://localhost:3000"
    admin_base_url: str = "http://localhost:3001"
    cors_origins: str = (
        "http://localhost:3000,http://localhost:3001,http://127.0.0.1:3000,http://127.0.0.1:3001"
    )

    # Admin Authentication, JWT & Session Security
    jwt_secret_key: str = ""
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 30
    refresh_token_session_hours: int = 12
    invitation_expire_hours: int = 48
    reset_token_expire_minutes: int = 30
    cookie_secure: bool = False
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    expose_dev_reset_link: bool = False

    # Optional legacy admin key header check for non-interactive CLI calls
    admin_api_key: str = ""

    @property
    def effective_jwt_secret(self) -> str:
        return self.jwt_secret_key.strip() or _EPHEMERAL_DEV_JWT_SECRET

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def has_live_aba_credentials(self) -> bool:
        return bool(self.aba_payway_merchant_id.strip() and self.aba_payway_api_key.strip())

    @property
    def effective_webhook_secret(self) -> str:
        return self.aba_payway_api_key.strip() or self.aba_payway_callback_secret


@lru_cache
def get_settings() -> Settings:
    return Settings()
