from fastapi import APIRouter, Body, Cookie, Depends, Header, HTTPException, Request, Response, status
from sqlalchemy.orm import Session, joinedload
from ..config import Settings, get_settings
from ..database import get_db
from ..dependencies.auth import AuthenticatedAdmin, get_auth_service, get_current_admin, verify_csrf_token
from ..models import AuthSessionModel, RoleModel, RolePermissionModel, UserModel
from ..schemas import (
    AdminUserOut,
    AuthLoginRequest,
    AuthRefreshRequest,
    AuthRegisterRequest,
    AuthSessionOut,
    AuthTokenResponse,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    UpdateProfileRequest,
)
from ..services.auth_service import AuthService, auth_verification_cache, build_admin_user_out, ensure_utc, utcnow

router = APIRouter(prefix="/api/auth", tags=["Admin Authentication"])

REFRESH_COOKIE_NAME = "kova_refresh_token"
CSRF_COOKIE_NAME = "kova_csrf_token"


def _set_auth_cookies(
    response: Response,
    settings: Settings,
    raw_refresh: str,
    csrf_token: str,
    remember_me: bool,
) -> None:
    refresh_max_age = settings.refresh_token_expire_days * 86400 if remember_me else None
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=raw_refresh,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/api/auth",
        max_age=refresh_max_age,
    )
    response.set_cookie(
        key=CSRF_COOKIE_NAME,
        value=csrf_token,
        httponly=False,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/",
        max_age=refresh_max_age,
    )


def _clear_auth_cookies(response: Response, settings: Settings) -> None:
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        path="/api/auth",
        samesite=settings.cookie_samesite,
        secure=settings.cookie_secure,
    )
    response.delete_cookie(
        key=CSRF_COOKIE_NAME,
        path="/",
        samesite=settings.cookie_samesite,
        secure=settings.cookie_secure,
    )


@router.post("/login", response_model=AuthTokenResponse)
def login_admin(
    payload: AuthLoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
    service: AuthService = Depends(get_auth_service),
) -> AuthTokenResponse:
    ip_address = request.client.host if request.client else "unknown"
    user_agent = request.headers.get("User-Agent", "Unknown Browser")
    token_resp, raw_refresh, csrf_token, remember_me = service.login(
        db, payload, ip_address=ip_address, user_agent=user_agent
    )
    _set_auth_cookies(response, settings, raw_refresh, csrf_token, remember_me)
    return token_resp


@router.post("/register", response_model=AdminUserOut, status_code=status.HTTP_201_CREATED)
def register_admin(
    payload: AuthRegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
    service: AuthService = Depends(get_auth_service),
) -> AdminUserOut:
    ip_address = request.client.host if request.client else "unknown"
    return service.register_with_invitation(db, payload, ip_address=ip_address)


@router.post("/refresh", response_model=AuthTokenResponse)
def refresh_admin_token(
    request: Request,
    response: Response,
    payload: AuthRefreshRequest | None = Body(default=None),
    refresh_cookie: str | None = Cookie(default=None, alias=REFRESH_COOKIE_NAME),
    _: None = Depends(verify_csrf_token),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
    service: AuthService = Depends(get_auth_service),
) -> AuthTokenResponse:
    raw_refresh = (
        (payload.refresh_token if payload and payload.refresh_token else None)
        or refresh_cookie
        or ""
    )
    ip_address = request.client.host if request.client else "unknown"
    user_agent = request.headers.get("User-Agent", "Unknown Browser")
    try:
        token_resp, next_refresh, csrf_token, remember_me = service.refresh_session(
            db, raw_refresh, ip_address=ip_address, user_agent=user_agent
        )
    except Exception:
        _clear_auth_cookies(response, settings)
        raise
    _set_auth_cookies(response, settings, next_refresh, csrf_token, remember_me)
    return token_resp


@router.post("/logout")
def logout_admin(
    response: Response,
    refresh_cookie: str | None = Cookie(default=None, alias=REFRESH_COOKIE_NAME),
    authorization: str = Header(default="", alias="Authorization"),
    _: None = Depends(verify_csrf_token),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
    service: AuthService = Depends(get_auth_service),
) -> dict[str, bool]:
    session_id: str | None = None
    if authorization.lower().startswith("bearer "):
        try:
            decoded = service.decode_access_token(authorization[7:].strip())
            session_id = str(decoded.get("sid") or "") or None
        except Exception:
            session_id = None
    service.logout(db, refresh_cookie, session_id)
    _clear_auth_cookies(response, settings)
    return {"ok": True}


@router.get("/me", response_model=AdminUserOut)
def get_me(
    current: AuthenticatedAdmin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminUserOut:
    user = (
        db.query(UserModel)
        .options(
            joinedload(UserModel.role)
            .joinedload(RoleModel.role_permissions)
            .joinedload(RolePermissionModel.permission)
        )
        .filter(UserModel.id == current.user_id)
        .first()
    )
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    return build_admin_user_out(db, user)


@router.put("/me", response_model=AdminUserOut)
def update_me(
    payload: UpdateProfileRequest,
    current: AuthenticatedAdmin = Depends(get_current_admin),
    db: Session = Depends(get_db),
    service: AuthService = Depends(get_auth_service),
) -> AdminUserOut:
    user = db.get(UserModel, current.user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    return service.update_profile(db, user, payload)


@router.get("/sessions", response_model=list[AuthSessionOut])
def list_my_sessions(
    current: AuthenticatedAdmin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> list[AuthSessionOut]:
    now = utcnow()
    rows = (
        db.query(AuthSessionModel)
        .filter(
            AuthSessionModel.user_id == current.user_id,
            AuthSessionModel.revoked_at.is_(None),
        )
        .order_by(AuthSessionModel.last_used_at.desc())
        .all()
    )
    active: list[AuthSessionOut] = []
    for row in rows:
        exp = ensure_utc(row.expires_at)
        if exp and exp > now:
            active.append(
                AuthSessionOut(
                    id=row.id,
                    user_agent=row.user_agent,
                    ip_address=row.ip_address,
                    remember_me=row.remember_me,
                    is_current=(row.id == current.session_id),
                    created_at=row.created_at,
                    last_used_at=row.last_used_at,
                    expires_at=row.expires_at,
                )
            )
    return active


@router.delete("/sessions/{session_id}")
def revoke_my_session(
    session_id: str,
    current: AuthenticatedAdmin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> dict[str, bool]:
    row = (
        db.query(AuthSessionModel)
        .filter(
            AuthSessionModel.id == session_id,
            AuthSessionModel.user_id == current.user_id,
        )
        .first()
    )
    if row and row.revoked_at is None:
        row.revoked_at = utcnow()
        db.commit()
    auth_verification_cache.invalidate(session_id=session_id)
    return {"ok": True}


@router.post("/forgot-password")
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
    service: AuthService = Depends(get_auth_service),
) -> dict[str, object]:
    ip_address = request.client.host if request.client else "unknown"
    return service.request_password_reset(db, payload.email, ip_address=ip_address)


@router.post("/reset-password")
def reset_password(
    payload: ResetPasswordRequest,
    db: Session = Depends(get_db),
    service: AuthService = Depends(get_auth_service),
) -> dict[str, object]:
    return service.reset_password(db, payload)
