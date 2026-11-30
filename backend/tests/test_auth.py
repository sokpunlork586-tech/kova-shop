import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["JWT_SECRET_KEY"] = "test_jwt_secret_key_that_is_over_32_bytes_long"
os.environ["EXPOSE_DEV_RESET_LINK"] = "true"

from app.config import get_settings  # noqa: E402
from app.database import Base, get_db  # noqa: E402
import app.main as main_module  # noqa: E402
from app.models import AdminInvitationModel, AuthSessionModel, PasswordResetTokenModel, PaymentMethodModel, RoleModel, UserModel  # noqa: E402
from app.seed import seed_database  # noqa: E402
from app.services.auth_service import auth_rate_limiter, auth_verification_cache, hash_password  # noqa: E402


@pytest.fixture()
def auth_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    get_settings.cache_clear()
    auth_rate_limiter.clear()
    auth_verification_cache.invalidate()
    db_file = tmp_path / "test_auth.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
    )
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    with TestingSession() as db:
        seed_database(db)

    monkeypatch.setattr(main_module, "engine", engine)
    monkeypatch.setattr(main_module, "SessionLocal", TestingSession)
    app = main_module.create_app()

    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        yield client, TestingSession


def _login(client: TestClient, email: str, password: str, remember_me: bool = True):
    return client.post(
        "/api/auth/login",
        json={"email": email, "password": password, "remember_me": remember_me},
    )


def test_1_unauthenticated_admin_routes_rejected(auth_client):
    client, _ = auth_client
    for path in (
        "/api/auth/me",
        "/api/admin/users",
        "/api/admin/roles",
        "/api/admin/orders",
        "/api/admin/payments",
        "/api/admin/dashboard/overview",
    ):
        res = client.get(path)
        assert res.status_code == 401


def test_2_login_me_refresh_rotation_replay_protection_and_logout(auth_client):
    client, Session = auth_client
    res = _login(client, "admin@minimalstore.com", "Admin@12345!", remember_me=True)
    assert res.status_code == 200
    body = res.json()
    assert body["user"]["email"] == "admin@minimalstore.com"
    assert body["user"]["role"] == "SUPER_ADMIN"
    token1 = body["access_token"]
    csrf1 = body["csrf_token"]
    refresh_cookie_1 = res.cookies.get("kova_refresh_token")
    assert refresh_cookie_1

    # /api/auth/me succeeds with access token
    me_res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token1}"})
    assert me_res.status_code == 200
    assert me_res.json()["role"] == "SUPER_ADMIN"

    # Refresh token rotation requires CSRF header when refresh cookie is present
    bad_csrf = client.post("/api/auth/refresh", headers={"X-CSRF-Token": "wrong"})
    assert bad_csrf.status_code == 403

    ref_res = client.post("/api/auth/refresh", headers={"X-CSRF-Token": csrf1})
    assert ref_res.status_code == 200
    ref_body = ref_res.json()
    token2 = ref_body["access_token"]
    csrf2 = ref_body["csrf_token"]
    refresh_cookie_2 = ref_res.cookies.get("kova_refresh_token")
    assert refresh_cookie_2 and refresh_cookie_2 != refresh_cookie_1

    # Replaying old rotated refresh token fails AND revokes token family
    replay_res = client.post(
        "/api/auth/refresh",
        json={"refresh_token": refresh_cookie_1},
        headers={"X-CSRF-Token": csrf2},
    )
    assert replay_res.status_code == 401

    # Because replay revoked the family, token2's session is also invalidated
    after_replay_me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token2}"})
    assert after_replay_me.status_code == 401

    # Fresh login + clean logout invalidates session
    res2 = _login(client, "admin@minimalstore.com", "Admin@12345!")
    assert res2.status_code == 200
    b2 = res2.json()
    out_res = client.post(
        "/api/auth/logout",
        headers={
            "Authorization": f"Bearer {b2['access_token']}",
            "X-CSRF-Token": b2["csrf_token"],
        },
    )
    assert out_res.status_code == 200
    with Session() as db:
        active = db.query(AuthSessionModel).filter(AuthSessionModel.revoked_at.is_(None)).count()
        assert active == 0


def test_3_public_registration_blocked_and_invitation_flow_works(auth_client):
    client, Session = auth_client

    # Public registration with invalid invitation fails
    bad_reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Unauthorized User",
            "email": "attacker@example.com",
            "password": "Strong@Password1",
            "confirm_password": "Strong@Password1",
            "invitation_code": "INVALID-CODE-1234",
        },
    )
    assert bad_reg.status_code == 403

    # Sign in as Super Admin and create an ADMIN invitation
    login_data = _login(client, "admin@minimalstore.com", "Admin@12345!").json()
    headers = {"Authorization": f"Bearer {login_data['access_token']}"}
    inv_res = client.post(
        "/api/admin/invitations",
        json={"email": "new.manager@minimalstore.com", "role_name": "ADMIN", "expires_in_hours": 24},
        headers=headers,
    )
    assert inv_res.status_code == 201
    invite_code = inv_res.json()["invitation_code"]

    # Weak password rejected
    weak_reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "New Manager",
            "email": "new.manager@minimalstore.com",
            "password": "weakpassword",
            "confirm_password": "weakpassword",
            "invitation_code": invite_code,
        },
    )
    assert weak_reg.status_code == 422

    # Valid registration succeeds and ignores any attempted role escalation
    ok_reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "New Manager",
            "email": "new.manager@minimalstore.com",
            "phone": "+855 12 111 222",
            "password": "Manager@2026!",
            "confirm_password": "Manager@2026!",
            "invitation_code": invite_code,
        },
    )
    assert ok_reg.status_code == 201
    assert ok_reg.json()["role"] == "ADMIN"

    # Reusing the invitation code fails (409)
    reuse_reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "New Manager Two",
            "email": "new.manager@minimalstore.com",
            "password": "Manager@2026!",
            "confirm_password": "Manager@2026!",
            "invitation_code": invite_code,
        },
    )
    assert reuse_reg.status_code == 409

    # Expired invitation fails (410)
    inv2 = client.post(
        "/api/admin/invitations",
        json={"email": "expired@minimalstore.com", "role_name": "STAFF", "expires_in_hours": 1},
        headers=headers,
    ).json()
    with Session() as db:
        row = db.get(AdminInvitationModel, inv2["id"])
        row.expires_at = datetime.now(timezone.utc) - timedelta(hours=2)
        db.commit()
    exp_reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Expired Invitee",
            "email": "expired@minimalstore.com",
            "password": "Staff@2026!",
            "confirm_password": "Staff@2026!",
            "invitation_code": inv2["invitation_code"],
        },
    )
    assert exp_reg.status_code == 410


def test_4_rbac_roles_and_super_admin_user_management(auth_client):
    client, _ = auth_client
    super_token = _login(client, "admin@minimalstore.com", "Admin@12345!").json()["access_token"]
    admin_token = _login(client, "alex@kovastudio.com", "Admin@12345!").json()["access_token"]
    staff_token = _login(client, "staff@minimalstore.com", "Staff@12345!").json()["access_token"]

    # STAFF can view orders/products, CANNOT view payments/reports or manage users
    assert client.get("/api/admin/orders", headers={"Authorization": f"Bearer {staff_token}"}).status_code == 200
    assert client.get("/api/admin/products", headers={"Authorization": f"Bearer {staff_token}"}).status_code == 200
    assert client.get("/api/admin/payments", headers={"Authorization": f"Bearer {staff_token}"}).status_code == 403
    assert client.get("/api/admin/reports/sales", headers={"Authorization": f"Bearer {staff_token}"}).status_code == 403
    assert client.get("/api/admin/users", headers={"Authorization": f"Bearer {staff_token}"}).status_code == 403

    # ADMIN can view payments/reports, CANNOT manage admin users or invitations
    assert client.get("/api/admin/payments", headers={"Authorization": f"Bearer {admin_token}"}).status_code == 200
    assert client.get("/api/admin/reports/sales", headers={"Authorization": f"Bearer {admin_token}"}).status_code == 200
    assert client.get("/api/admin/users", headers={"Authorization": f"Bearer {admin_token}"}).status_code == 403

    # SUPER_ADMIN can list users, change role, suspend/reactivate user
    users = client.get("/api/admin/users", headers={"Authorization": f"Bearer {super_token}"}).json()
    staff_user = next(u for u in users if u["email"] == "staff@minimalstore.com")

    role_upd = client.put(
        f"/api/admin/users/{staff_user['id']}/role",
        json={"role_name": "ADMIN"},
        headers={"Authorization": f"Bearer {super_token}"},
    )
    assert role_upd.status_code == 200
    assert role_upd.json()["role"] == "ADMIN"

    # Deactivate user -> existing JWT session is rejected immediately (401) and login returns 403
    deact = client.put(
        f"/api/admin/users/{staff_user['id']}/status",
        json={"is_active": False},
        headers={"Authorization": f"Bearer {super_token}"},
    )
    assert deact.status_code == 200
    assert deact.json()["is_active"] is False
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {staff_token}"}).status_code == 401
    assert _login(client, "staff@minimalstore.com", "Staff@12345!").status_code == 403


def test_5_forgot_password_reset_and_login_lockout(auth_client):
    client, Session = auth_client

    # Forgot password returns generic message for unknown email too
    unknown_res = client.post("/api/auth/forgot-password", json={"email": "nobody@example.com"})
    assert unknown_res.status_code == 200

    # Forgot password for existing admin generates single-use reset link
    fp_res = client.post("/api/auth/forgot-password", json={"email": "alex@kovastudio.com"})
    assert fp_res.status_code == 200
    reset_url = fp_res.json()["debug_reset_url"]
    token = reset_url.split("token=")[-1]

    # Reset password succeeds
    reset_res = client.post(
        "/api/auth/reset-password",
        json={
            "token": token,
            "new_password": "AlexNew@2026!",
            "confirm_password": "AlexNew@2026!",
        },
    )
    assert reset_res.status_code == 200

    # Reusing single-use token fails
    reuse_res = client.post(
        "/api/auth/reset-password",
        json={
            "token": token,
            "new_password": "AlexNew2@2026!",
            "confirm_password": "AlexNew2@2026!",
        },
    )
    assert reuse_res.status_code == 409

    # Old password fails, new password succeeds
    assert _login(client, "alex@kovastudio.com", "Admin@12345!").status_code == 401
    assert _login(client, "alex@kovastudio.com", "AlexNew@2026!").status_code == 200

    # Lockout after 5 failed attempts
    for _ in range(5):
        _login(client, "staff@minimalstore.com", "Wrong@Pass123")
    locked = _login(client, "staff@minimalstore.com", "Staff@12345!")
    assert locked.status_code == 423


def test_6_standard_user_role_denied_admin_endpoints(auth_client):
    client, Session = auth_client
    with Session() as db:
        user_role = db.query(RoleModel).filter(RoleModel.name == "USER").first()
        assert user_role is not None
        db.add(
            UserModel(
                id="usr-plain-user",
                full_name="Standard User",
                email="user@minimalstore.com",
                hashed_password=hash_password("User@12345!"),
                role_id=user_role.id,
                is_active=True,
                is_verified=True,
            )
        )
        db.commit()

    token = _login(client, "user@minimalstore.com", "User@12345!").json()["access_token"]
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 200
    for path in ("/api/admin/dashboard/overview", "/api/admin/orders", "/api/admin/products", "/api/admin/users"):
        assert client.get(path, headers={"Authorization": f"Bearer {token}"}).status_code == 403


def test_7_dashboard_bootstrap_respects_rbac_and_returns_expected_data(auth_client):
    client, _ = auth_client
    super_token = _login(client, "admin@minimalstore.com", "Admin@12345!").json()["access_token"]
    staff_token = _login(client, "staff@minimalstore.com", "Staff@12345!").json()["access_token"]

    super_boot = client.get(
        "/api/admin/dashboard/bootstrap",
        headers={"Authorization": f"Bearer {super_token}"},
    )
    assert super_boot.status_code == 200
    s_data = super_boot.json()
    assert len(s_data["overview"]) == 4
    assert len(s_data["revenue"]) == 12
    assert len(s_data["order_distribution"]) == 5
    assert len(s_data["orders"]) >= 5

    staff_boot = client.get(
        "/api/admin/dashboard/bootstrap",
        headers={"Authorization": f"Bearer {staff_token}"},
    )
    assert staff_boot.status_code == 200
    st_data = staff_boot.json()
    assert len(st_data["overview"]) == 4
    assert st_data["revenue"] == []  # STAFF lacks reports:view
    assert len(st_data["orders"]) >= 5


def test_8_payment_methods_selected_from_database_and_checkout_persists(auth_client):
    client, Session = auth_client
    res = client.get("/api/payment-methods")
    assert res.status_code == 200
    methods = res.json()
    assert [m["id"] for m in methods] == ["aba_payway", "khqr", "cod"]

    with Session() as db:
        khqr = db.get(PaymentMethodModel, "khqr")
        assert khqr is not None
        khqr.enabled = False
        db.commit()

    res_filtered = client.get("/api/payment-methods")
    assert res_filtered.status_code == 200
    assert [m["id"] for m in res_filtered.json()] == ["aba_payway", "cod"]

    checkout_res = client.post(
        "/api/checkout",
        json={
            "full_name": "Test Buyer",
            "email": "buyer@example.com",
            "phone": "+855 12 345 678",
            "address": "123 Norodom Blvd",
            "city": "Phnom Penh",
            "province": "Phnom Penh",
            "postal_code": "120101",
            "country": "Cambodia",
            "payment_method": "aba_payway",
            "items": [{"product_id": "men-tee-port", "size": "M", "quantity": 1}],
        },
    )
    assert checkout_res.status_code == 201
    order_data = checkout_res.json()

    order_lookup = client.get(f"/api/orders/{order_data['order_number']}")
    assert order_lookup.status_code == 200
    assert order_lookup.json()["payment_reference"] == order_data["payment_reference"]


def test_9_health_and_readiness_endpoints_expose_no_secrets(auth_client):
    client, _ = auth_client
    health_res = client.get("/health")
    assert health_res.status_code == 200
    assert health_res.json() == {"status": "healthy", "service": "kova-api"}

    ready_res = client.get("/health/ready")
    assert ready_res.status_code == 200
    assert ready_res.json() == {"status": "ready", "service": "kova-api"}
