import logging
from typing import Any
from .config import Settings

_SENSITIVE_KEYS = {
    "authorization",
    "cookie",
    "set-cookie",
    "x-csrf-token",
    "x-admin-key",
    "x-payway-hmac-sha512",
    "password",
    "hashed_password",
    "new_password",
    "confirm_password",
    "token",
    "access_token",
    "refresh_token",
    "csrf_token",
    "secret",
    "jwt_secret_key",
    "api_key",
    "aba_payway_api_key",
    "database_url",
}


def _scrub_mapping(obj: Any) -> Any:
    if isinstance(obj, dict):
        cleaned: dict[str, Any] = {}
        for k, v in obj.items():
            key_lower = str(k).lower()
            if key_lower in _SENSITIVE_KEYS or any(
                part in key_lower for part in ("password", "secret", "token", "api_key")
            ):
                cleaned[k] = "[REDACTED]"
            else:
                cleaned[k] = _scrub_mapping(v)
        return cleaned
    if isinstance(obj, list):
        return [_scrub_mapping(item) for item in obj]
    return obj


def _sentry_before_send(event: dict[str, Any], _hint: dict[str, Any]) -> dict[str, Any]:
    return _scrub_mapping(event)


def init_backend_monitoring(settings: Settings) -> None:
    """Configure application logging and initialize Sentry when SENTRY_DSN is set."""
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
    )

    dsn = settings.sentry_dsn.strip()
    if not dsn:
        return

    import sentry_sdk
    from sentry_sdk.integrations.fastapi import FastApiIntegration
    from sentry_sdk.integrations.sqlalchemy import SqlalchemyIntegration

    sentry_sdk.init(
        dsn=dsn,
        environment=settings.app_env,
        release=settings.app_release,
        traces_sample_rate=max(0.0, min(settings.sentry_traces_sample_rate, 1.0)),
        send_default_pii=False,
        before_send=_sentry_before_send,
        integrations=[
            FastApiIntegration(transaction_style="endpoint"),
            SqlalchemyIntegration(),
        ],
    )
