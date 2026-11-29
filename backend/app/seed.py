from datetime import datetime, timedelta, timezone
from decimal import Decimal
from sqlalchemy.orm import Session
from .models import (
    CustomerModel,
    OrderItemModel,
    OrderModel,
    PaymentEventModel,
    PaymentMethodModel,
    PaymentModel,
    PermissionModel,
    ProductModel,
    RoleModel,
    RolePermissionModel,
    UserModel,
)
from .services.auth_service import hash_password


SEED_PRODUCTS = [
    ("men-tee-port", "KV-M-101", "mens-essential-tee-port", "Men's Essential Tee (Port)", "Men", "Essential Tees", "Port", Decimal("30.00"), 68, "/src/assets/images/mens_tee_port_1795837396318.jpg"),
    ("men-tee-deep-forest", "KV-M-102", "mens-essential-tee-deep-forest", "Men's Essential Tee (Deep Forest)", "Men", "Essential Tees", "Deep Forest", Decimal("30.00"), 44, "/src/assets/images/mens_tee_port_1795837396318.jpg"),
    ("men-tee-bone", "KV-M-103", "mens-essential-tee-bone", "Men's Essential Tee (Bone)", "Men", "Essential Tees", "Bone", Decimal("30.00"), 52, "/src/assets/images/mens_tee_port_1795837396318.jpg"),
    ("men-tee-charcoal", "KV-M-104", "mens-essential-tee-charcoal", "Men's Essential Tee (Charcoal)", "Men", "Essential Tees", "Charcoal", Decimal("30.00"), 85, "/src/assets/images/mens_tee_port_1795837396318.jpg"),
    ("men-tee-washed-indigo", "KV-M-105", "mens-essential-tee-washed-indigo", "Men's Essential Tee (Washed Indigo)", "Men", "Essential Tees", "Washed Indigo", Decimal("30.00"), 53, "/src/assets/images/mens_tee_port_1795837396318.jpg"),
    ("men-tee-black", "KV-M-106", "mens-essential-tee-black", "Men's Essential Tee (Black)", "Men", "Essential Tees", "Black", Decimal("30.00"), 40, "/src/assets/images/mens_tee_port_1795837396318.jpg"),
    ("men-tee-heather-gray", "KV-M-107", "mens-essential-tee-heather-gray", "Men's Essential Tee (Heather Gray)", "Men", "Essential Tees", "Heather Gray", Decimal("30.00"), 39, "/src/assets/images/mens_tee_port_1795837396318.jpg"),
    ("men-tee-olive", "KV-M-108", "mens-essential-tee-olive", "Men's Essential Tee (Olive)", "Men", "Essential Tees", "Olive", Decimal("24.00"), 32, "/src/assets/images/mens_tee_port_1795837396318.jpg"),
    ("men-crew-deep-forest", "KV-M-109", "mens-heavyweight-crewneck-deep-forest", "Men's Heavyweight Crewneck (Deep Forest)", "Men", "Fleece & Layers", "Deep Forest", Decimal("84.00"), 46, "/src/assets/images/mens_sweatshirt_forest_1795837400107.jpg"),
    ("men-crew-charcoal", "KV-M-110", "mens-heavyweight-crewneck-charcoal", "Men's Heavyweight Crewneck (Charcoal)", "Men", "Fleece & Layers", "Charcoal", Decimal("84.00"), 31, "/src/assets/images/mens_sweatshirt_forest_1795837400107.jpg"),
    ("men-crew-bone", "KV-M-111", "mens-heavyweight-crewneck-bone", "Men's Heavyweight Crewneck (Bone)", "Men", "Fleece & Layers", "Bone", Decimal("74.00"), 28, "/src/assets/images/mens_sweatshirt_forest_1795837400107.jpg"),
    ("men-crew-washed-indigo", "KV-M-112", "mens-heavyweight-crewneck-washed-indigo", "Men's Heavyweight Crewneck (Washed Indigo)", "Men", "Fleece & Layers", "Washed Indigo", Decimal("84.00"), 72, "/src/assets/images/mens_sweatshirt_forest_1795837400107.jpg"),
    ("women-tee-clay", "KV-W-113", "womens-essential-boxy-tee-clay", "Women's Essential Boxy Tee (Clay)", "Women", "Essential Tees", "Clay", Decimal("32.00"), 64, "/src/assets/images/womens_tee_clay_1795837400778.jpg"),
    ("women-tee-bone", "KV-W-114", "womens-essential-boxy-tee-bone", "Women's Essential Boxy Tee (Bone)", "Women", "Essential Tees", "Bone", Decimal("32.00"), 51, "/src/assets/images/womens_tee_clay_1795837400778.jpg"),
    ("women-tee-deep-forest", "KV-W-115", "womens-essential-boxy-tee-deep-forest", "Women's Essential Boxy Tee (Deep Forest)", "Women", "Essential Tees", "Deep Forest", Decimal("32.00"), 90, "/src/assets/images/womens_tee_clay_1795837400778.jpg"),
    ("women-tee-black", "KV-W-116", "womens-essential-boxy-tee-black", "Women's Essential Boxy Tee (Black)", "Women", "Essential Tees", "Black", Decimal("32.00"), 42, "/src/assets/images/womens_tee_clay_1795837400778.jpg"),
    ("women-tee-heather-gray", "KV-W-117", "womens-essential-boxy-tee-heather-gray", "Women's Essential Boxy Tee (Heather Gray)", "Women", "Essential Tees", "Heather Gray", Decimal("32.00"), 41, "/src/assets/images/womens_tee_clay_1795837400778.jpg"),
    ("women-tee-washed-indigo", "KV-W-118", "womens-essential-boxy-tee-washed-indigo", "Women's Essential Boxy Tee (Washed Indigo)", "Women", "Essential Tees", "Washed Indigo", Decimal("26.00"), 38, "/src/assets/images/womens_tee_clay_1795837400778.jpg"),
    ("women-crew-olive", "KV-W-119", "womens-relaxed-crew-olive", "Women's Relaxed French Terry Crew (Olive)", "Women", "Fleece & Layers", "Olive", Decimal("86.00"), 29, "/src/assets/images/mens_sweatshirt_forest_1795837400107.jpg"),
    ("women-crew-charcoal", "KV-W-120", "womens-relaxed-crew-charcoal", "Women's Relaxed French Terry Crew (Charcoal)", "Women", "Fleece & Layers", "Charcoal", Decimal("86.00"), 27, "/src/assets/images/mens_sweatshirt_forest_1795837400107.jpg"),
    ("object-walnut-desk-set", "KV-O-121", "walnut-desk-tray-stoneware-set", "Walnut Desk Tray & Stoneware Set", "Objects", "Workspace", "American Walnut", Decimal("124.00"), 19, "/src/assets/images/object_walnut_desk_set_1795837401104.jpg"),
    ("object-canvas-tote-khaki", "KV-O-122", "waxed-canvas-everyday-tote-field-khaki", "Waxed Canvas Everyday Tote (Field Khaki)", "Objects", "Carry", "Field Khaki", Decimal("98.00"), 34, "/src/assets/images/object_canvas_tote_1795837402121.jpg"),
    ("object-canvas-tote-charcoal", "KV-O-123", "waxed-canvas-everyday-tote-charcoal", "Waxed Canvas Everyday Tote (Charcoal)", "Objects", "Carry", "Charcoal", Decimal("98.00"), 58, "/src/assets/images/object_canvas_tote_1795837402121.jpg"),
    ("object-canvas-tote-olive", "KV-O-124", "waxed-canvas-everyday-tote-olive-drab", "Waxed Canvas Everyday Tote (Olive Drab)", "Objects", "Carry", "Olive Drab", Decimal("84.00"), 35, "/src/assets/images/object_canvas_tote_1795837402121.jpg"),
]


def _insert_sample_order(db: Session, sample: tuple) -> None:
    """Insert a single seeded order, item, payment, and payment event record."""
    (
        ord_id,
        ord_num,
        cust,
        prod_id,
        size,
        qty,
        sub,
        ship,
        tot,
        pay_status,
        ord_status,
        method,
        pay_ref,
        txn_id,
        created_at,
        paid_at,
    ) = sample
    prod = db.get(ProductModel, prod_id)
    if not prod or db.get(OrderModel, ord_id):
        return
    if db.query(PaymentModel).filter(PaymentModel.payment_reference == pay_ref).first():
        return

    order = OrderModel(
        id=ord_id,
        order_number=ord_num,
        customer_id=cust.id,
        customer_name=cust.full_name,
        customer_email=cust.email,
        customer_phone=cust.phone,
        shipping_address=cust.address,
        shipping_city=cust.city,
        shipping_province=cust.province,
        shipping_postal_code=cust.postal_code,
        shipping_country=cust.country,
        subtotal=sub,
        shipping_fee=ship,
        discount=Decimal("0.00"),
        total_amount=tot,
        currency="USD",
        payment_status=pay_status,
        order_status=ord_status,
        inventory_deducted=(pay_status == "Paid"),
        created_at=created_at,
    )
    db.add(order)
    db.flush()

    db.add(
        OrderItemModel(
            id=f"item-{ord_id}",
            order_id=ord_id,
            product_id=prod.id,
            product_name=prod.name,
            color_name=prod.color_name,
            size=size,
            quantity=qty,
            unit_price=prod.unit_price,
            line_total=sub,
            image_src=prod.image_src,
        )
    )

    payment = PaymentModel(
        id=f"pay-{ord_id}",
        order_id=ord_id,
        payment_reference=pay_ref,
        transaction_id=txn_id,
        payment_provider="aba_payway" if method != "cod" else "cod",
        payment_method=method,
        amount=tot,
        currency="USD",
        payment_status=pay_status,
        failure_reason="Card authorization declined by issuer" if pay_status == "Failed" else None,
        paid_at=paid_at,
        created_at=created_at,
    )
    db.add(payment)
    db.flush()

    db.add(
        PaymentEventModel(
            id=f"evt-{ord_id}",
            payment_id=payment.id,
            event_type=f"payment.{pay_status.lower()}",
            provider_event_id=f"seed_{txn_id}_{pay_status.lower()}",
            event_payload=f'{{"tran_id": "{txn_id}", "status": "{pay_status}"}}',
            processed_at=created_at,
            created_at=created_at,
        )
    )


RBAC_PERMISSIONS = [
    ("perm-dashboard-view", "dashboard:view", "Access dashboard overview and order summary"),
    ("perm-products-read", "products:read", "View store catalog and inventory levels"),
    ("perm-products-write", "products:write", "Create, edit, and delete catalog products"),
    ("perm-categories-read", "categories:read", "View store categories"),
    ("perm-categories-write", "categories:write", "Create, update, and remove categories"),
    ("perm-orders-read", "orders:read", "View customer orders and fulfillment details"),
    ("perm-orders-write", "orders:write", "Update customer order fulfillment statuses"),
    ("perm-payments-read", "payments:read", "Inspect payment records, webhooks, and KPIs"),
    ("perm-payments-refund", "payments:refund", "Issue payment refunds through gateway"),
    ("perm-customers-read", "customers:read", "View customer directory and order history"),
    ("perm-reports-view", "reports:view", "View revenue, analytics, and sales reports"),
    ("perm-settings-manage", "settings:manage", "Update store configuration and notifications"),
    ("perm-users-manage", "users:manage", "Manage administrator accounts, roles, and statuses"),
    ("perm-roles-manage", "roles:manage", "Inspect and assign RBAC roles and permissions"),
    ("perm-invitations-manage", "invitations:manage", "Issue and audit administrator invitation codes"),
]

RBAC_ROLES = [
    ("role-super-admin", "SUPER_ADMIN", "Full system access including admin user, role, and invitation governance."),
    ("role-admin", "ADMIN", "Manage products, categories, orders, payments, customers, and reports."),
    ("role-staff", "STAFF", "Access permitted operational modules (orders, products, customers); no user or role management."),
    ("role-user", "USER", "Standard user account without admin management permissions."),
]

ROLE_PERMISSION_MAP: dict[str, list[str]] = {
    "SUPER_ADMIN": [p[1] for p in RBAC_PERMISSIONS],
    "ADMIN": [
        "dashboard:view",
        "products:read",
        "products:write",
        "categories:read",
        "categories:write",
        "orders:read",
        "orders:write",
        "payments:read",
        "payments:refund",
        "customers:read",
        "reports:view",
        "settings:manage",
    ],
    "STAFF": [
        "dashboard:view",
        "products:read",
        "categories:read",
        "orders:read",
        "orders:write",
        "customers:read",
    ],
    "USER": [],
}


def seed_rbac_and_admins(db: Session) -> None:
    """Seed RBAC roles, permissions, mappings, and initial admin accounts idempotently."""
    perm_by_name: dict[str, PermissionModel] = {}
    for perm_id, perm_name, desc in RBAC_PERMISSIONS:
        perm = db.query(PermissionModel).filter(PermissionModel.name == perm_name).first()
        if not perm:
            perm = PermissionModel(id=perm_id, name=perm_name, description=desc)
            db.add(perm)
        perm_by_name[perm_name] = perm
    db.flush()

    role_by_name: dict[str, RoleModel] = {}
    for role_id, role_name, desc in RBAC_ROLES:
        role = db.query(RoleModel).filter(RoleModel.name == role_name).first()
        if not role:
            role = RoleModel(id=role_id, name=role_name, description=desc)
            db.add(role)
        role_by_name[role_name] = role
    db.flush()

    for role_name, perm_names in ROLE_PERMISSION_MAP.items():
        role = role_by_name[role_name]
        for perm_name in perm_names:
            perm = perm_by_name[perm_name]
            exists = (
                db.query(RolePermissionModel)
                .filter(
                    RolePermissionModel.role_id == role.id,
                    RolePermissionModel.permission_id == perm.id,
                )
                .first()
            )
            if not exists:
                db.add(
                    RolePermissionModel(
                        id=f"rp-{role.id}-{perm.id}",
                        role_id=role.id,
                        permission_id=perm.id,
                    )
                )
    db.flush()

    # Seed initial administrators only if the users table has no accounts yet
    if db.query(UserModel).count() == 0:
        seed_accounts = [
            (
                "usr-super-admin",
                "MinimalStore Super Admin",
                "admin@minimalstore.com",
                "+855 12 900 001",
                "Admin@12345!",
                role_by_name["SUPER_ADMIN"].id,
            ),
            (
                "usr-admin-alex",
                "Alex Stone",
                "alex@kovastudio.com",
                "+855 12 900 002",
                "Admin@12345!",
                role_by_name["ADMIN"].id,
            ),
            (
                "usr-staff-ops",
                "Sophea Operations",
                "staff@minimalstore.com",
                "+855 12 900 003",
                "Staff@12345!",
                role_by_name["STAFF"].id,
            ),
        ]
        for uid, name, email, phone, raw_pw, r_id in seed_accounts:
            db.add(
                UserModel(
                    id=uid,
                    full_name=name,
                    email=email,
                    phone=phone,
                    hashed_password=hash_password(raw_pw),
                    role_id=r_id,
                    is_active=True,
                    is_verified=True,
                )
            )
    db.flush()


SEED_PAYMENT_METHODS = [
    (
        "aba_payway",
        "ABA PayWay",
        "Pay securely with Visa, Mastercard, or ABA Mobile via PayWay.",
        "aba_payway",
        True,
        1,
    ),
    (
        "khqr",
        "KHQR (ABA Pay / Bakong)",
        "Scan dynamic KHQR code with ABA Mobile or any KHQR banking app.",
        "aba_payway",
        True,
        2,
    ),
    (
        "cod",
        "Cash on Delivery",
        "Pay in cash upon courier arrival.",
        "cod",
        True,
        3,
    ),
]


def seed_database(db: Session) -> None:
    seed_rbac_and_admins(db)
    for method_id, label, description, provider, enabled, sort_order in SEED_PAYMENT_METHODS:
        if not db.get(PaymentMethodModel, method_id):
            db.add(
                PaymentMethodModel(
                    id=method_id,
                    label=label,
                    description=description,
                    provider=provider,
                    enabled=enabled,
                    sort_order=sort_order,
                )
            )
    db.flush()

    for row in SEED_PRODUCTS:
        if not db.get(ProductModel, row[0]):
            db.add(
                ProductModel(
                    id=row[0],
                    sku=row[1],
                    slug=row[2],
                    name=row[3],
                    category=row[4],
                    subcategory=row[5],
                    color_name=row[6],
                    unit_price=row[7],
                    stock=row[8],
                    image_src=row[9],
                )
            )
    db.flush()

    now = datetime.now(timezone.utc)
    if db.query(OrderModel).count() > 0:
        # Ensure recovered checkout reference PAY-9B7FF970A3 exists on pre-seeded DBs
        if not db.query(PaymentModel).filter(PaymentModel.payment_reference == "PAY-9B7FF970A3").first():
            cust = db.get(CustomerModel, "cust-01")
            if not cust:
                cust = CustomerModel(
                    id="cust-01",
                    full_name="Jane Doe",
                    email="jane.doe@example.com",
                    phone="+855 12 345 678",
                    address="412 Norodom Blvd",
                    city="Phnom Penh",
                    province="Phnom Penh",
                    postal_code="120101",
                    country="Cambodia",
                )
                db.add(cust)
                db.flush()
            _insert_sample_order(
                db,
                (
                    "ord-9b7ff970a3",
                    "KV-970103",
                    cust,
                    "men-tee-port",
                    "M",
                    1,
                    Decimal("30.00"),
                    Decimal("8.00"),
                    Decimal("38.00"),
                    "Paid",
                    "Confirmed",
                    "aba_payway",
                    "PAY-9B7FF970A3",
                    "ABA-TXN-9B7FF970A3",
                    now - timedelta(minutes=30),
                    now - timedelta(minutes=29),
                ),
            )
        db.commit()
        return

    demo_customers = [
        CustomerModel(
            id="cust-01",
            full_name="Jane Doe",
            email="jane.doe@example.com",
            phone="+855 12 345 678",
            address="412 Norodom Blvd",
            city="Phnom Penh",
            province="Phnom Penh",
            postal_code="120101",
            country="Cambodia",
        ),
        CustomerModel(
            id="cust-02",
            full_name="John Smith",
            email="john.smith@example.com",
            phone="+855 17 223 910",
            address="88 Street 240",
            city="Phnom Penh",
            province="Phnom Penh",
            postal_code="120207",
            country="Cambodia",
        ),
        CustomerModel(
            id="cust-03",
            full_name="Sarah Lee",
            email="sarah.lee@example.com",
            phone="+855 92 814 552",
            address="19 Sivutha Blvd",
            city="Siem Reap",
            province="Siem Reap",
            postal_code="171201",
            country="Cambodia",
        ),
        CustomerModel(
            id="cust-04",
            full_name="David Kim",
            email="david.kim@example.com",
            phone="+855 88 509 331",
            address="740 Ekareach St",
            city="Preah Sihanouk",
            province="Sihanoukville",
            postal_code="180000",
            country="Cambodia",
        ),
    ]
    for customer in demo_customers:
        db.add(customer)
    db.flush()

    samples = [
        (
            "ord-235467",
            "KV-235467",
            demo_customers[0],
            "men-crew-deep-forest",
            "M",
            1,
            Decimal("84.00"),
            Decimal("0.00"),
            Decimal("84.00"),
            "Paid",
            "Delivered",
            "aba_payway",
            "PAY-235467",
            "ABA-TXN-890124",
            now - timedelta(days=2),
            now - timedelta(days=2),
        ),
        (
            "ord-235468",
            "KV-235468",
            demo_customers[1],
            "men-tee-port",
            "L",
            1,
            Decimal("30.00"),
            Decimal("8.00"),
            Decimal("38.00"),
            "Paid",
            "Processing",
            "khqr",
            "PAY-235468",
            "ABA-KHQR-890125",
            now - timedelta(days=1),
            now - timedelta(days=1),
        ),
        (
            "ord-235469",
            "KV-235469",
            demo_customers[2],
            "women-tee-clay",
            "S",
            2,
            Decimal("60.00"),
            Decimal("8.00"),
            Decimal("68.00"),
            "Pending",
            "Pending Payment",
            "aba_payway",
            "PAY-235469",
            "ABA-TXN-890126",
            now - timedelta(hours=4),
            None,
        ),
        (
            "ord-235470",
            "KV-235470",
            demo_customers[3],
            "object-walnut-desk-set",
            "One Size",
            1,
            Decimal("118.00"),
            Decimal("0.00"),
            Decimal("118.00"),
            "Failed",
            "Pending Payment",
            "aba_payway",
            "PAY-235470",
            "ABA-TXN-890127",
            now - timedelta(hours=8),
            None,
        ),
        (
            "ord-9b7ff970a3",
            "KV-970103",
            demo_customers[0],
            "men-tee-port",
            "M",
            1,
            Decimal("30.00"),
            Decimal("8.00"),
            Decimal("38.00"),
            "Paid",
            "Confirmed",
            "aba_payway",
            "PAY-9B7FF970A3",
            "ABA-TXN-9B7FF970A3",
            now - timedelta(minutes=30),
            now - timedelta(minutes=29),
        ),
    ]

    for sample in samples:
        _insert_sample_order(db, sample)

    db.commit()
