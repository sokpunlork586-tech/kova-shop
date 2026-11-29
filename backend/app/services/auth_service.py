from collections import defaultdict, deque
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import hashlib
import logging
import re
import secrets
from threading import Lock
import time
import uuid
import bcrypt
from fastapi import HTTPException, status
import jwt
from sqlalchemy.orm import Session, joinedload
from ..config import Settings
from ..models import (
    AdminInvitationModel,
    AuthSessionModel,
    PasswordResetTokenModel,
    PermissionModel,
    RoleModel,
    RolePermissionModel,
    UserModel,
)
from ..schemas import (
    AdminInvitationOut,
    AdminUserOut,
    AuthLoginRequest,
    AuthRegisterRequest,
    AuthTokenResponse,
    CreateInvitationRequest,
    CreateInvitationResponse,
    ResetPasswordRequest,
    UpdateProfileRequest,
)

logger = logging.getLogger("kova.auth")

MAX_FAILED_ATTEMPTS = 5
LOCKOUT_MINUTES = 15


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def ensure_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


def hash_password(plain_password: str) -> str:
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(plain_password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except ValueError:
        return False


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def validate_password_strength(password: str) -> None:
    """Enforce password complexity requirements matching registration UI rules."""
    errors: list[str] = []
    if len(password) < 8:
        errors.append("at least 8 characters")
    if not re.search(r"[A-Z]", password):
        errors.append("one uppercase letter")
    if not re.search(r"[a-z]", password):
        errors.append("one lowercase letter")
    if not re.search(r"[0-9]", password):
        errors.append("one number")
    if not re.search(r"[^A-Za-z0-9]", password):
        errors.append("one special character")
    if errors:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Password must contain {', '.join(errors)}.",
        )


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter for auth endpoints."""

    def __init__(self) -> None:
        self._hits: dict[str, deque[datetime]] = defaultdict(deque)
        self._lock = Lock()

    def check(self, key: str, max_requests: int, window_seconds: int) -> None:
        now = utcnow()
        cutoff = now - timedelta(seconds=window_seconds)
        with self._lock:
            dq = self._hits[key]
            while dq and dq[0] < cutoff:
                dq.popleft()
            if len(dq) >= max_requests:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many authentication requests. Please wait before trying again.",
                    headers={"Retry-After": str(window_seconds)},
                )
            dq.append(now)

    def clear(self) -> None:
        with self._lock:
            self._hits.clear()


auth_rate_limiter = SlidingWindowRateLimiter()


@dataclass
class CachedPrincipal:
    user_id: str
    role_name: str
    permissions: set[str]
    session_expires_at: datetime | None
    cached_until: float


class AuthVerificationCache:
    """Short-TTL (10s) cache eliminating repeated remote auth DB lookups across concurrent bursts."""

    def __init__(self, ttl_seconds: float = 10.0) -> None:
        self._ttl = ttl_seconds
        self._entries: dict[tuple[str, str | None], CachedPrincipal] = {}
        self._lock = Lock()

    def get(self, user_id: str, session_id: str | None) -> CachedPrincipal | None:
        now_mono = time.monotonic()
        with self._lock:
            entry = self._entries.get((user_id, session_id))
            if not entry:
                return None
            if entry.cached_until < now_mono:
                self._entries.pop((user_id, session_id), None)
                return None
            return entry

    def set(
        self,
        user_id: str,
        session_id: str | None,
        role_name: str,
        permissions: set[str],
        session_expires_at: datetime | None,
    ) -> None:
        with self._lock:
            self._entries[(user_id, session_id)] = CachedPrincipal(
                user_id=user_id,
                role_name=role_name,
                permissions=permissions,
                session_expires_at=session_expires_at,
                cached_until=time.monotonic() + self._ttl,
            )

    def invalidate(self, *, user_id: str | None = None, session_id: str | None = None) -> None:
        with self._lock:
            if user_id is None and session_id is None:
                self._entries.clear()
                return
            for key in list(self._entries.keys()):
                k_uid, k_sid = key
                if (user_id is not None and k_uid == user_id) or (
                    session_id is not None and k_sid == session_id
                ):
                    self._entries.pop(key, None)


auth_verification_cache = AuthVerificationCache(ttl_seconds=10.0)


def extract_loaded_permissions(user: UserModel) -> list[str] | None:
    """Extract sorted permission names when UserModel.role.role_permissions was eager-loaded."""
    if not user.role or "role_permissions" not in user.role.__dict__:
        return None
    names = [
        rp.permission.name
        for rp in user.role.role_permissions
        if getattr(rp, "permission", None) is not None
    ]
    return sorted(names)


def get_role_permissions(db: Session, role_id: str) -> list[str]:
    rows = (
        db.query(PermissionModel.name)
        .join(RolePermissionModel, RolePermissionModel.permission_id == PermissionModel.id)
        .filter(RolePermissionModel.role_id == role_id)
        .order_by(PermissionModel.name.asc())
        .all()
    )
    return [row[0] for row in rows]


def build_admin_user_out(db: Session, user: UserModel) -> AdminUserOut:
    role = user.role or db.get(RoleModel, user.role_id)
    role_name = role.name if role else "STAFF"
    permissions = extract_loaded_permissions(user)
    if permissions is None:
        permissions = get_role_permissions(db, user.role_id)
    return AdminUserOut(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        role=role_name,
        role_id=user.role_id,
        permissions=permissions,
        is_active=user.is_active,
        is_verified=user.is_verified,
        last_login_at=user.last_login_at,
        created_at=user.created_at,
        updated_at=user.updated_at,
    )


def build_invitation_out(db: Session, inv: AdminInvitationModel) -> AdminInvitationOut:
    role = inv.role or db.get(RoleModel, inv.role_id)
    now = utcnow()
    expires_at = ensure_utc(inv.expires_at) or now
    inv_status: str = "Used" if inv.used_at else ("Expired" if expires_at < now else "Pending")
    return AdminInvitationOut(
        id=inv.id,
        email=inv.email,
        role_name=role.name if role else "STAFF",
        role_id=inv.role_id,
        expires_at=inv.expires_at,
        used_at=inv.used_at,
        created_by=inv.created_by,
        created_at=inv.created_at,
        status=inv_status,  # type: ignore[arg-type]
    )


class AuthService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def create_access_token(self, user: UserModel, permissions: list[str], session_id: str) -> str:
        now = utcnow()
        exp = now + timedelta(minutes=self.settings.access_token_expire_minutes)
        role_name = user.role.name if user.role else "STAFF"
        payload = {
            "sub": user.id,
            "email": user.email,
            "role": role_name,
            "permissions": permissions,
            "sid": session_id,
            "type": "access",
            "iat": int(now.timestamp()),
            "exp": int(exp.timestamp()),
        }
        return jwt.encode(
            payload,
            self.settings.effective_jwt_secret,
            algorithm=self.settings.jwt_algorithm,
        )

    def decode_access_token(self, token: str) -> dict:
        try:
            payload = jwt.decode(
                token,
                self.settings.effective_jwt_secret,
                algorithms=[self.settings.jwt_algorithm],
            )
        except jwt.ExpiredSignatureError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Access token has expired.",
                headers={"WWW-Authenticate": "Bearer"},
            ) from exc
        except jwt.InvalidTokenError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication token.",
                headers={"WWW-Authenticate": "Bearer"},
            ) from exc

        if payload.get("type") != "access" or not payload.get("sub"):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Malformed authentication token.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        return payload

    def _create_session_and_tokens(
        self,
        db: Session,
        user: UserModel,
        remember_me: bool,
        user_agent: str,
        ip_address: str,
        token_family: str | None = None,
    ) -> tuple[AuthTokenResponse, str, str]:
        raw_refresh = secrets.token_urlsafe(48)
        csrf_token = secrets.token_urlsafe(32)
        now = utcnow()
        ttl = (
            timedelta(days=self.settings.refresh_token_expire_days)
            if remember_me
            else timedelta(hours=self.settings.refresh_token_session_hours)
        )
        session = AuthSessionModel(
            id=f"sess-{uuid.uuid4().hex[:14]}",
            user_id=user.id,
            token_family=token_family or f"fam-{uuid.uuid4().hex[:12]}",
            refresh_token_hash=hash_token(raw_refresh),
            user_agent=(user_agent or "Unknown Browser")[:250],
            ip_address=(ip_address or "unknown")[:60],
            remember_me=remember_me,
            expires_at=now + ttl,
            created_at=now,
            last_used_at=now,
        )
        db.add(session)
        db.flush()

        user_out = build_admin_user_out(db, user)
        auth_verification_cache.set(
            user_id=user.id,
            session_id=session.id,
            role_name=user_out.role,
            permissions=set(user_out.permissions),
            session_expires_at=session.expires_at,
        )
        access_token = self.create_access_token(user, user_out.permissions, session.id)
        response = AuthTokenResponse(
            access_token=access_token,
            expires_in=self.settings.access_token_expire_minutes * 60,
            csrf_token=csrf_token,
            user=user_out,
        )
        return response, raw_refresh, csrf_token

    def login(
        self,
        db: Session,
        payload: AuthLoginRequest,
        ip_address: str,
        user_agent: str,
    ) -> tuple[AuthTokenResponse, str, str, bool]:
        normalized_email = payload.email.strip().lower()
        if "@" not in normalized_email:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Please enter a valid email address.",
            )

        auth_rate_limiter.check(f"login:{ip_address}:{normalized_email}", max_requests=10, window_seconds=60)

        user = (
            db.query(UserModel)
            .options(
                joinedload(UserModel.role)
                .joinedload(RoleModel.role_permissions)
                .joinedload(RolePermissionModel.permission)
            )
            .filter(UserModel.email == normalized_email)
            .first()
        )
        now = utcnow()

        if user and user.locked_until:
            locked_until = ensure_utc(user.locked_until)
            if locked_until and locked_until > now:
                raise HTTPException(
                    status_code=status.HTTP_423_LOCKED,
                    detail="Account temporarily locked after repeated failed login attempts. Try again in 15 minutes.",
                )

        if not user or not verify_password(payload.password, user.hashed_password):
            if user:
                user.failed_login_attempts += 1
                if user.failed_login_attempts >= MAX_FAILED_ATTEMPTS:
                    user.locked_until = now + timedelta(minutes=LOCKOUT_MINUTES)
                db.commit()
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email address or password.",
            )

        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This administrator account has been deactivated. Contact a Super Admin.",
            )

        user.failed_login_attempts = 0
        user.locked_until = None
        user.last_login_at = now
        token_resp, raw_refresh, csrf_token = self._create_session_and_tokens(
            db,
            user,
            remember_me=payload.remember_me,
            user_agent=user_agent,
            ip_address=ip_address,
        )
        db.commit()
        return token_resp, raw_refresh, csrf_token, payload.remember_me

    def register_with_invitation(
        self,
        db: Session,
        payload: AuthRegisterRequest,
        ip_address: str,
    ) -> AdminUserOut:
        normalized_email = payload.email.strip().lower()
        if "@" not in normalized_email:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Please enter a valid email address.",
            )

        auth_rate_limiter.check(f"register:{ip_address}", max_requests=10, window_seconds=300)

        if payload.password != payload.confirm_password:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Password and confirmation password do not match.",
            )
        validate_password_strength(payload.password)

        inv_hash = hash_token(payload.invitation_code.strip())
        invitation = (
            db.query(AdminInvitationModel)
            .filter(AdminInvitationModel.token_hash == inv_hash)
            .first()
        )
        now = utcnow()
        if not invitation:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Invalid invitation code. Public administrator registration is disabled.",
            )
        if invitation.used_at is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This invitation code has already been used.",
            )
        expires_at = ensure_utc(invitation.expires_at)
        if expires_at and expires_at < now:
            raise HTTPException(
                status_code=status.HTTP_410_GONE,
                detail="This invitation code has expired. Request a new invitation from a Super Admin.",
            )
        if invitation.email.strip().lower() != normalized_email:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Invitation email does not match the provided email address.",
            )

        existing = db.query(UserModel).filter(UserModel.email == normalized_email).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An administrator account with this email already exists.",
            )

        user = UserModel(
            id=f"usr-{uuid.uuid4().hex[:12]}",
            full_name=payload.full_name.strip(),
            email=normalized_email,
            phone=payload.phone.strip() if payload.phone and payload.phone.strip() else None,
            hashed_password=hash_password(payload.password),
            role_id=invitation.role_id,
            is_active=True,
            is_verified=True,
        )
        db.add(user)
        invitation.used_at = now
        db.commit()
        db.refresh(user)
        return build_admin_user_out(db, user)

    def refresh_session(
        self,
        db: Session,
        raw_refresh_token: str,
        ip_address: str,
        user_agent: str,
    ) -> tuple[AuthTokenResponse, str, str, bool]:
        if not raw_refresh_token:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Missing refresh token.",
            )

        token_digest = hash_token(raw_refresh_token)
        session = (
            db.query(AuthSessionModel)
            .filter(AuthSessionModel.refresh_token_hash == token_digest)
            .first()
        )
        if not session:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid refresh session.",
            )

        now = utcnow()
        if session.revoked_at is not None:
            # Refresh token replay detected: revoke the entire token family immediately
            db.query(AuthSessionModel).filter(
                AuthSessionModel.token_family == session.token_family,
                AuthSessionModel.revoked_at.is_(None),
            ).update({"revoked_at": now})
            db.commit()
            auth_verification_cache.invalidate(user_id=session.user_id)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Refresh token has already been rotated or revoked. Please sign in again.",
            )

        expires_at = ensure_utc(session.expires_at)
        if not expires_at or expires_at < now:
            session.revoked_at = now
            db.commit()
            auth_verification_cache.invalidate(session_id=session.id)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Refresh session expired. Please sign in again.",
            )

        user = (
            db.query(UserModel)
            .options(
                joinedload(UserModel.role)
                .joinedload(RoleModel.role_permissions)
                .joinedload(RolePermissionModel.permission)
            )
            .filter(UserModel.id == session.user_id)
            .first()
        )
        if not user or not user.is_active:
            session.revoked_at = now
            db.commit()
            auth_verification_cache.invalidate(user_id=session.user_id)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Administrator account is inactive.",
            )

        session.revoked_at = now
        session.last_used_at = now
        auth_verification_cache.invalidate(session_id=session.id)
        token_resp, next_refresh, csrf_token = self._create_session_and_tokens(
            db,
            user,
            remember_me=session.remember_me,
            user_agent=user_agent,
            ip_address=ip_address,
            token_family=session.token_family,
        )
        # Link rotated successor session for audit trail
        next_sid = jwt.decode(
            token_resp.access_token,
            self.settings.effective_jwt_secret,
            algorithms=[self.settings.jwt_algorithm],
        ).get("sid")
        session.replaced_by_session_id = next_sid
        db.commit()
        return token_resp, next_refresh, csrf_token, session.remember_me

    def logout(self, db: Session, raw_refresh_token: str | None, session_id: str | None) -> None:
        now = utcnow()
        revoked = False
        if raw_refresh_token:
            sess = (
                db.query(AuthSessionModel)
                .filter(AuthSessionModel.refresh_token_hash == hash_token(raw_refresh_token))
                .first()
            )
            if sess and sess.revoked_at is None:
                sess.revoked_at = now
                revoked = True
        if session_id:
            sess_by_id = db.get(AuthSessionModel, session_id)
            if sess_by_id and sess_by_id.revoked_at is None:
                sess_by_id.revoked_at = now
                revoked = True
        if revoked:
            db.commit()
        if session_id:
            auth_verification_cache.invalidate(session_id=session_id)

    def request_password_reset(self, db: Session, email: str, ip_address: str) -> dict[str, object]:
        normalized_email = email.strip().lower()
        if "@" not in normalized_email:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Please enter a valid email address.",
            )

        auth_rate_limiter.check(f"forgot:{ip_address}:{normalized_email}", max_requests=5, window_seconds=300)

        user = (
            db.query(UserModel)
            .options(
                joinedload(UserModel.role)
                .joinedload(RoleModel.role_permissions)
                .joinedload(RolePermissionModel.permission)
            )
            .filter(UserModel.email == normalized_email)
            .first()
        )
        debug_reset_url: str | None = None
        if user and user.is_active:
            now = utcnow()
            db.query(PasswordResetTokenModel).filter(
                PasswordResetTokenModel.user_id == user.id,
                PasswordResetTokenModel.used_at.is_(None),
            ).update({"used_at": now})

            raw_token = secrets.token_urlsafe(32)
            reset_row = PasswordResetTokenModel(
                id=f"rst-{uuid.uuid4().hex[:12]}",
                user_id=user.id,
                token_hash=hash_token(raw_token),
                expires_at=now + timedelta(minutes=self.settings.reset_token_expire_minutes),
            )
            db.add(reset_row)
            db.commit()

            reset_url = f"{self.settings.admin_base_url.rstrip('/')}/admin/reset-password?token={raw_token}"
            logger.info("Admin password reset link generated for %s: %s", user.email, reset_url)
            if self.settings.expose_dev_reset_link:
                debug_reset_url = reset_url

        response: dict[str, object] = {
            "ok": True,
            "message": "If an active administrator account exists for that email, password reset instructions have been sent.",
        }
        if debug_reset_url:
            response["debug_reset_url"] = debug_reset_url
        return response

    def reset_password(self, db: Session, payload: ResetPasswordRequest) -> dict[str, object]:
        if payload.new_password != payload.confirm_password:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="New password and confirmation password do not match.",
            )
        validate_password_strength(payload.new_password)

        token_row = (
            db.query(PasswordResetTokenModel)
            .filter(PasswordResetTokenModel.token_hash == hash_token(payload.token.strip()))
            .first()
        )
        now = utcnow()
        if not token_row:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid password reset token.",
            )
        if token_row.used_at is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This password reset token has already been used.",
            )
        expires_at = ensure_utc(token_row.expires_at)
        if not expires_at or expires_at < now:
            raise HTTPException(
                status_code=status.HTTP_410_GONE,
                detail="This password reset token has expired. Please request a new reset link.",
            )

        user = db.get(UserModel, token_row.user_id)
        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Administrator account not found or deactivated.",
            )

        user.hashed_password = hash_password(payload.new_password)
        user.failed_login_attempts = 0
        user.locked_until = None
        token_row.used_at = now
        # Invalidate all existing sessions upon password reset
        db.query(AuthSessionModel).filter(
            AuthSessionModel.user_id == user.id,
            AuthSessionModel.revoked_at.is_(None),
        ).update({"revoked_at": now})
        db.commit()
        auth_verification_cache.invalidate(user_id=user.id)

        return {"ok": True, "message": "Password has been reset successfully. You may now sign in."}

    def update_profile(self, db: Session, user: UserModel, payload: UpdateProfileRequest) -> AdminUserOut:
        user.full_name = payload.full_name.strip()
        user.phone = payload.phone.strip() if payload.phone and payload.phone.strip() else None
        db.commit()
        db.refresh(user)
        return build_admin_user_out(db, user)

    def create_invitation(
        self, db: Session, payload: CreateInvitationRequest, created_by_user_id: str
    ) -> CreateInvitationResponse:
        normalized_email = payload.email.strip().lower()
        if "@" not in normalized_email:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Please provide a valid email address for the invitation.",
            )
        if db.query(UserModel).filter(UserModel.email == normalized_email).first():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A user with this email already has an administrator account.",
            )
        role = db.query(RoleModel).filter(RoleModel.name == payload.role_name).first()
        if not role:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Role '{payload.role_name}' does not exist.",
            )

        raw_code = f"KOVA-{secrets.token_urlsafe(12)}"
        inv = AdminInvitationModel(
            id=f"inv-{uuid.uuid4().hex[:12]}",
            email=normalized_email,
            token_hash=hash_token(raw_code),
            role_id=role.id,
            expires_at=utcnow() + timedelta(hours=payload.expires_in_hours),
            created_by=created_by_user_id,
        )
        db.add(inv)
        db.commit()
        db.refresh(inv)
        out = build_invitation_out(db, inv)
        return CreateInvitationResponse(**out.model_dump(), invitation_code=raw_code)
