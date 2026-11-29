from dataclasses import dataclass
from fastapi import Cookie, Depends, Header, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from ..config import Settings, get_settings
from ..database import get_db
from ..models import AuthSessionModel, RoleModel, RolePermissionModel, UserModel
from ..services.auth_service import (
    AuthService,
    auth_verification_cache,
    ensure_utc,
    extract_loaded_permissions,
    get_role_permissions,
    utcnow,
)


@dataclass
class AuthenticatedAdmin:
    user_id: str
    role_name: str
    permissions: set[str]
    session_id: str | None


def get_auth_service(settings: Settings = Depends(get_settings)) -> AuthService:
    return AuthService(settings)


def verify_csrf_token(
    csrf_cookie: str | None = Cookie(default=None, alias="kova_csrf_token"),
    x_csrf_token: str = Header(default="", alias="X-CSRF-Token"),
) -> None:
    """Validate double-submit CSRF token when cookie-backed refresh session is present."""
    if csrf_cookie and x_csrf_token != csrf_cookie:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid or missing CSRF verification token.",
        )


def get_current_admin(
    authorization: str = Header(default="", alias="Authorization"),
    db: Session = Depends(get_db),
    auth_service: AuthService = Depends(get_auth_service),
) -> AuthenticatedAdmin:
    if not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = authorization[7:].strip()
    payload = auth_service.decode_access_token(token)
    user_id = str(payload.get("sub") or "")
    session_id = str(payload.get("sid") or "") or None
    now = utcnow()

    cached = auth_verification_cache.get(user_id, session_id)
    if cached:
        if cached.session_expires_at and cached.session_expires_at < now:
            auth_verification_cache.invalidate(session_id=session_id)
        else:
            return AuthenticatedAdmin(
                user_id=cached.user_id,
                role_name=cached.role_name,
                permissions=cached.permissions,
                session_id=session_id,
            )

    user = (
        db.query(UserModel)
        .options(
            joinedload(UserModel.role)
            .joinedload(RoleModel.role_permissions)
            .joinedload(RolePermissionModel.permission)
        )
        .filter(UserModel.id == user_id)
        .first()
    )
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Administrator account is inactive or missing.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    session_expires_at = None
    if session_id:
        session = db.get(AuthSessionModel, session_id)
        exp = ensure_utc(session.expires_at) if session else None
        if not session or session.revoked_at is not None or not exp or exp < now:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session has been revoked or expired. Please sign in again.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        session_expires_at = exp

    role_name = user.role.name if user.role else "STAFF"
    loaded_perms = extract_loaded_permissions(user)
    permissions = set(
        loaded_perms if loaded_perms is not None else get_role_permissions(db, user.role_id)
    )
    auth_verification_cache.set(
        user_id=user.id,
        session_id=session_id,
        role_name=role_name,
        permissions=permissions,
        session_expires_at=session_expires_at,
    )
    return AuthenticatedAdmin(
        user_id=user.id,
        role_name=role_name,
        permissions=permissions,
        session_id=session_id,
    )


def require_permission(permission_name: str):
    """Enforce RBAC permission on FastAPI admin endpoints."""

    def dependency(
        current: AuthenticatedAdmin = Depends(get_current_admin),
    ) -> AuthenticatedAdmin:
        if current.role_name == "SUPER_ADMIN" or permission_name in current.permissions:
            return current
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Insufficient permissions ({permission_name} required).",
        )

    return dependency


def require_roles(*allowed_roles: str):
    """Enforce strict role membership (e.g. SUPER_ADMIN)."""

    def dependency(
        current: AuthenticatedAdmin = Depends(get_current_admin),
    ) -> AuthenticatedAdmin:
        if current.role_name in allowed_roles:
            return current
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access restricted to roles: {', '.join(allowed_roles)}.",
        )

    return dependency
