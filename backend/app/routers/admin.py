from datetime import datetime, timezone
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import case, func
from sqlalchemy.orm import Session, joinedload, selectinload
from ..config import Settings, get_settings
from ..database import get_db
from ..dependencies.auth import AuthenticatedAdmin, get_auth_service, require_permission
from ..models import (
    AdminInvitationModel,
    AdminNotificationModel,
    AuthSessionModel,
    CustomerModel,
    OrderModel,
    PaymentModel,
    ProductModel,
    RoleModel,
    RolePermissionModel,
    UserModel,
)
from ..schemas import (
    AdminInvitationOut,
    AdminNotificationOut,
    AdminOrderOut,
    AdminPaymentDetailOut,
    AdminPaymentKpis,
    AdminPaymentOut,
    AdminPaymentsListResponse,
    AdminUserOut,
    CreateInvitationRequest,
    CreateInvitationResponse,
    OrderItemSummary,
    PaymentEventOut,
    RefundPaymentRequest,
    RoleOut,
    UpdateAdminOrderStatusRequest,
    UpdateUserRoleRequest,
    UpdateUserStatusRequest,
)
from ..services.auth_service import (
    AuthService,
    auth_verification_cache,
    build_admin_user_out,
    build_invitation_out,
    get_role_permissions,
    utcnow,
)
from ..services.payment_service import PaymentService

router = APIRouter(prefix="/api/admin", tags=["Admin Operations & RBAC"])


def get_payment_service(settings: Settings = Depends(get_settings)) -> PaymentService:
    return PaymentService(settings)


def _to_admin_payment_out(payment: PaymentModel, order: OrderModel) -> AdminPaymentOut:
    return AdminPaymentOut(
        id=payment.id,
        order_id=order.id,
        order_number=order.order_number,
        customer_name=order.customer_name,
        customer_email=order.customer_email,
        payment_reference=payment.payment_reference,
        transaction_id=payment.transaction_id,
        payment_provider=payment.payment_provider,
        payment_method=payment.payment_method,
        amount=float(payment.amount),
        refunded_amount=float(payment.refunded_amount),
        currency=payment.currency,
        payment_status=payment.payment_status,  # type: ignore[arg-type]
        order_status=order.order_status,  # type: ignore[arg-type]
        failure_reason=payment.failure_reason,
        paid_at=payment.paid_at,
        created_at=payment.created_at,
    )


@router.get("/payments", response_model=AdminPaymentsListResponse)
def list_admin_payments(
    q: str = Query(default=""),
    status_filter: str = Query(default="", alias="status"),
    method: str = Query(default=""),
    date_from: str = Query(default=""),
    date_to: str = Query(default=""),
    db: Session = Depends(get_db),
    _: AuthenticatedAdmin = Depends(require_permission("payments:read")),
) -> AdminPaymentsListResponse:
    all_rows = (
        db.query(PaymentModel, OrderModel)
        .join(OrderModel, PaymentModel.order_id == OrderModel.id)
        .order_by(PaymentModel.created_at.desc())
        .all()
    )

    total_revenue = Decimal("0.00")
    pending_count = 0
    failed_count = 0
    refunded_count = 0

    for pay, _ in all_rows:
        if pay.payment_status == "Paid":
            total_revenue += Decimal(str(pay.amount))
        elif pay.payment_status == "Partially Refunded":
            total_revenue += Decimal(str(pay.amount)) - Decimal(str(pay.refunded_amount))
            refunded_count += 1
        elif pay.payment_status == "Refunded":
            refunded_count += 1
        elif pay.payment_status in {"Pending", "Processing"}:
            pending_count += 1
        elif pay.payment_status in {"Failed", "Expired"}:
            failed_count += 1

    kpis = AdminPaymentKpis(
        total_payments=len(all_rows),
        total_revenue=float(total_revenue),
        pending_payments=pending_count,
        failed_payments=failed_count,
        refunded_payments=refunded_count,
    )

    search = q.strip().lower()
    from_dt = datetime.fromisoformat(date_from).replace(tzinfo=timezone.utc) if date_from else None
    to_dt = (
        datetime.fromisoformat(date_to).replace(hour=23, minute=59, second=59, tzinfo=timezone.utc)
        if date_to
        else None
    )

    filtered: list[AdminPaymentOut] = []
    for pay, ord_row in all_rows:
        if status_filter and status_filter != "All" and pay.payment_status != status_filter:
            continue
        if method and method != "All" and pay.payment_method != method:
            continue
        created_utc = (
            pay.created_at if pay.created_at.tzinfo else pay.created_at.replace(tzinfo=timezone.utc)
        )
        if from_dt and created_utc < from_dt:
            continue
        if to_dt and created_utc > to_dt:
            continue
        if search:
            haystack = " ".join(
                [
                    pay.id,
                    pay.payment_reference,
                    pay.transaction_id,
                    ord_row.order_number,
                    ord_row.customer_name,
                    ord_row.customer_email,
                ]
            ).lower()
            if search not in haystack:
                continue
        filtered.append(_to_admin_payment_out(pay, ord_row))

    return AdminPaymentsListResponse(kpis=kpis, payments=filtered)


@router.get("/payments/{payment_id}", response_model=AdminPaymentDetailOut)
def get_admin_payment_detail(
    payment_id: str,
    db: Session = Depends(get_db),
    _: AuthenticatedAdmin = Depends(require_permission("payments:read")),
) -> AdminPaymentDetailOut:
    payment = db.get(PaymentModel, payment_id)
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found.")
    order = db.get(OrderModel, payment.order_id)
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    base = _to_admin_payment_out(payment, order)
    return AdminPaymentDetailOut(
        **base.model_dump(),
        events=[
            PaymentEventOut(
                id=evt.id,
                event_type=evt.event_type,
                provider_event_id=evt.provider_event_id,
                event_payload=evt.event_payload,
                processed_at=evt.processed_at,
            )
            for evt in sorted(payment.events, key=lambda e: e.created_at, reverse=True)
        ],
        items=[
            OrderItemSummary(
                product_id=item.product_id,
                product_name=item.product_name,
                color_name=item.color_name,
                size=item.size,
                quantity=item.quantity,
                unit_price=float(item.unit_price),
                line_total=float(item.line_total),
                image_src=item.image_src,
            )
            for item in order.items
        ],
    )


@router.post("/payments/{payment_id}/refund", response_model=AdminPaymentOut)
def refund_admin_payment(
    payment_id: str,
    payload: RefundPaymentRequest,
    db: Session = Depends(get_db),
    service: PaymentService = Depends(get_payment_service),
    _: AuthenticatedAdmin = Depends(require_permission("payments:refund")),
) -> AdminPaymentOut:
    payment = service.refund_payment(db, payment_id, payload)
    order = db.get(OrderModel, payment.order_id)
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")
    return _to_admin_payment_out(payment, order)


@router.get("/orders/{order_id}/payments", response_model=list[AdminPaymentOut])
def get_order_payments(
    order_id: str,
    db: Session = Depends(get_db),
    _: AuthenticatedAdmin = Depends(require_permission("orders:read")),
) -> list[AdminPaymentOut]:
    order = db.get(OrderModel, order_id)
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")
    payments = (
        db.query(PaymentModel)
        .filter(PaymentModel.order_id == order_id)
        .order_by(PaymentModel.created_at.desc())
        .all()
    )
    return [_to_admin_payment_out(p, order) for p in payments]


@router.get("/reports/payments")
def get_payments_report(
    db: Session = Depends(get_db),
    _: AuthenticatedAdmin = Depends(require_permission("reports:view")),
) -> dict[str, object]:
    by_method = (
        db.query(
            PaymentModel.payment_method,
            func.count(PaymentModel.id),
            func.coalesce(func.sum(PaymentModel.amount), 0),
        )
        .group_by(PaymentModel.payment_method)
        .all()
    )
    by_status = (
        db.query(
            PaymentModel.payment_status,
            func.count(PaymentModel.id),
            func.coalesce(func.sum(PaymentModel.amount), 0),
        )
        .group_by(PaymentModel.payment_status)
        .all()
    )
    return {
        "by_method": [
            {"method": method, "count": count, "amount": float(total)}
            for method, count, total in by_method
        ],
        "by_status": [
            {"status": pay_status, "count": count, "amount": float(total)}
            for pay_status, count, total in by_status
        ],
    }


@router.get("/orders", response_model=list[AdminOrderOut])
def list_admin_orders(
    db: Session = Depends(get_db),
    _: AuthenticatedAdmin = Depends(require_permission("orders:read")),
) -> list[AdminOrderOut]:
    orders = (
        db.query(OrderModel)
        .options(joinedload(OrderModel.items), joinedload(OrderModel.payments))
        .order_by(OrderModel.created_at.desc())
        .all()
    )
    result: list[AdminOrderOut] = []
    for ord_row in orders:
        paid_dates = [p.paid_at for p in ord_row.payments if p.paid_at is not None]
        latest_paid_at = max(paid_dates) if paid_dates else None
        summary = ", ".join(f"{it.product_name} (x{it.quantity})" for it in ord_row.items)
        result.append(
            AdminOrderOut(
                id=ord_row.id,
                order_number=ord_row.order_number,
                customer_id=ord_row.customer_id,
                customer_name=ord_row.customer_name,
                customer_email=ord_row.customer_email,
                customer_phone=ord_row.customer_phone,
                product_summary=summary or "Order Items",
                items=[
                    OrderItemSummary(
                        product_id=it.product_id,
                        product_name=it.product_name,
                        color_name=it.color_name,
                        size=it.size,
                        quantity=it.quantity,
                        unit_price=float(it.unit_price),
                        line_total=float(it.line_total),
                        image_src=it.image_src,
                    )
                    for it in ord_row.items
                ],
                subtotal=float(ord_row.subtotal),
                shipping_fee=float(ord_row.shipping_fee),
                discount=float(ord_row.discount),
                total_amount=float(ord_row.total_amount),
                currency=ord_row.currency,
                payment_status=ord_row.payment_status,  # type: ignore[arg-type]
                order_status=ord_row.order_status,  # type: ignore[arg-type]
                shipping_address=(
                    f"{ord_row.shipping_address}, {ord_row.shipping_city}, "
                    f"{ord_row.shipping_province} {ord_row.shipping_postal_code}"
                ),
                paid_at=latest_paid_at,
                created_at=ord_row.created_at,
            )
        )
    return result


@router.patch("/orders/{order_id}")
def update_admin_order_status(
    order_id: str,
    payload: UpdateAdminOrderStatusRequest,
    db: Session = Depends(get_db),
    _: AuthenticatedAdmin = Depends(require_permission("orders:write")),
) -> dict[str, str]:
    order = db.get(OrderModel, order_id)
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    latest_payment = (
        db.query(PaymentModel)
        .filter(PaymentModel.order_id == order.id)
        .order_by(PaymentModel.created_at.desc())
        .first()
    )
    is_cod = bool(latest_payment and latest_payment.payment_method == "cod")

    # Never confirm or ship an unpaid non-COD order without verified payment
    if payload.order_status in {"Confirmed", "Processing", "Shipped", "Delivered"}:
        if order.payment_status not in {"Paid", "Partially Refunded"} and not is_cod:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot confirm or fulfill an order without a verified payment.",
            )

    # Cancelled orders must NOT automatically transition payment_status to Refunded
    order.order_status = payload.order_status
    db.commit()
    return {"id": order.id, "order_status": order.order_status, "payment_status": order.payment_status}


@router.get("/notifications", response_model=list[AdminNotificationOut])
def list_admin_notifications(
    db: Session = Depends(get_db),
    _: AuthenticatedAdmin = Depends(require_permission("dashboard:view")),
) -> list[AdminNotificationOut]:
    rows = (
        db.query(AdminNotificationModel)
        .order_by(AdminNotificationModel.created_at.desc())
        .limit(20)
        .all()
    )
    return [
        AdminNotificationOut(
            id=r.id,
            title=r.title,
            message=r.message,
            target_section=r.target_section,
            tone=r.tone,
            read=r.read,
            created_at=r.created_at,
        )
        for r in rows
    ]


@router.get("/products")
def list_backend_products(
    db: Session = Depends(get_db),
    _: AuthenticatedAdmin = Depends(require_permission("products:read")),
) -> list[dict[str, object]]:
    products = db.query(ProductModel).order_by(ProductModel.sku.asc()).all()
    return [
        {
            "id": p.id,
            "sku": p.sku,
            "name": p.name,
            "category": p.category,
            "subcategory": p.subcategory,
            "colorName": p.color_name,
            "price": float(p.unit_price),
            "stock": p.stock,
            "status": (
                "Out of Stock" if p.stock == 0 else "Low Stock" if p.stock <= 14 else "In Stock"
            ),
            "imageSrc": p.image_src,
            "updatedAt": p.updated_at.strftime("%b %d, %Y") if p.updated_at else "Nov 28, 2026",
        }
        for p in products
    ]


def _build_overview_metrics(paid_total: float, order_count: int, customer_count: int) -> list[dict[str, object]]:
    avg_order = (paid_total / order_count) if order_count > 0 else 0.0
    return [
        {
            "id": "total_sales",
            "label": "Total Sales",
            "value": round(paid_total, 2),
            "formattedValue": f"${paid_total:,.2f}",
            "changePercent": 26.57,
            "comparisonLabel": "vs last month",
            "description": "Verified paid apparel and object sales revenue.",
        },
        {
            "id": "total_orders",
            "label": "Total Orders",
            "value": order_count,
            "formattedValue": f"{order_count:,}",
            "changePercent": 12.5,
            "comparisonLabel": "vs last month",
            "description": "Total storefront orders recorded in database.",
        },
        {
            "id": "total_customers",
            "label": "Total Customers",
            "value": customer_count,
            "formattedValue": f"{customer_count:,}",
            "changePercent": 8.3,
            "comparisonLabel": "vs last month",
            "description": "Registered customer profiles from checkout.",
        },
        {
            "id": "average_order_value",
            "label": "Average Order Value",
            "value": round(avg_order, 2),
            "formattedValue": f"${avg_order:,.2f}",
            "changePercent": 5.2,
            "comparisonLabel": "vs last month",
            "description": "Mean order value across recorded checkouts.",
        },
    ]


def _build_revenue_points(paid_nov: float) -> list[dict[str, object]]:
    months = [
        ("January", "Jan", 1, 13000, 224, 12500),
        ("February", "Feb", 2, 12500, 215, 13000),
        ("March", "Mar", 3, 15000, 258, 14000),
        ("April", "Apr", 4, 16000, 276, 15000),
        ("May", "May", 5, 17500, 304, 16000),
        ("June", "Jun", 6, 18000, 312, 17000),
        ("July", "Jul", 7, 19500, 338, 17500),
        ("August", "Aug", 8, 18500, 320, 18000),
        ("September", "Sep", 9, 15000, 264, 16500),
        ("October", "Oct", 10, 17000, 298, 17000),
        ("November", "Nov", 11, round(20500 + paid_nov, 2), 356, 19000),
        ("December", "Dec", 12, 24000, 418, 21500),
    ]
    return [
        {
            "month": m,
            "shortMonth": sm,
            "monthIndex": idx,
            "revenue": rev,
            "orders": ords,
            "target": tgt,
        }
        for m, sm, idx, rev, ords, tgt in months
    ]


def _build_order_distribution_counts(counts: dict[str, int]) -> list[dict[str, object]]:
    colors = {
        "Delivered": "#4DBB85",
        "Shipped": "#8B5CF6",
        "Processing": "#2799E8",
        "Pending": "#F2B84B",
        "Cancelled": "#E66B6B",
    }
    return [{"status": key, "count": val, "color": colors[key]} for key, val in counts.items()]


@router.get("/dashboard/overview")
def get_dashboard_overview(
    db: Session = Depends(get_db),
    _: AuthenticatedAdmin = Depends(require_permission("dashboard:view")),
) -> list[dict[str, object]]:
    row = db.query(
        db.query(func.coalesce(func.sum(PaymentModel.amount - PaymentModel.refunded_amount), 0))
        .filter(PaymentModel.payment_status.in_(["Paid", "Partially Refunded"]))
        .scalar_subquery(),
        db.query(func.count(OrderModel.id)).scalar_subquery(),
        db.query(func.count(CustomerModel.id)).scalar_subquery(),
    ).one()
    return _build_overview_metrics(float(row[0] or 0), int(row[1] or 0), int(row[2] or 0))


@router.get("/dashboard/revenue")
def get_dashboard_revenue(
    db: Session = Depends(get_db),
    _: AuthenticatedAdmin = Depends(require_permission("reports:view")),
) -> list[dict[str, object]]:
    paid_nov = float(
        db.query(func.coalesce(func.sum(PaymentModel.amount), 0))
        .filter(PaymentModel.payment_status == "Paid")
        .scalar()
        or 0
    )
    return _build_revenue_points(paid_nov)


@router.get("/dashboard/orders")
def get_dashboard_order_distribution(
    db: Session = Depends(get_db),
    _: AuthenticatedAdmin = Depends(require_permission("dashboard:view")),
) -> list[dict[str, object]]:
    grouped = (
        db.query(OrderModel.order_status, func.count(OrderModel.id))
        .group_by(OrderModel.order_status)
        .all()
    )
    counts = {"Delivered": 0, "Shipped": 0, "Processing": 0, "Pending": 0, "Cancelled": 0}
    for ord_status, cnt in grouped:
        if ord_status in {"Delivered", "Confirmed"}:
            counts["Delivered"] += cnt
        elif ord_status == "Shipped":
            counts["Shipped"] += cnt
        elif ord_status == "Processing":
            counts["Processing"] += cnt
        elif ord_status == "Cancelled":
            counts["Cancelled"] += cnt
        else:
            counts["Pending"] += cnt
    return _build_order_distribution_counts(counts)


@router.get("/dashboard/bootstrap")
def get_dashboard_bootstrap(
    db: Session = Depends(get_db),
    current: AuthenticatedAdmin = Depends(require_permission("dashboard:view")),
) -> dict[str, object]:
    """Consolidated initial dashboard payload executing minimal DB roundtrips."""
    can_reports = current.role_name == "SUPER_ADMIN" or "reports:view" in current.permissions
    can_orders = current.role_name == "SUPER_ADMIN" or "orders:read" in current.permissions

    agg = db.query(
        db.query(func.coalesce(func.sum(PaymentModel.amount - PaymentModel.refunded_amount), 0))
        .filter(PaymentModel.payment_status.in_(["Paid", "Partially Refunded"]))
        .scalar_subquery(),
        db.query(func.coalesce(func.sum(PaymentModel.amount), 0))
        .filter(PaymentModel.payment_status == "Paid")
        .scalar_subquery(),
        db.query(func.count(OrderModel.id)).scalar_subquery(),
        db.query(func.count(CustomerModel.id)).scalar_subquery(),
    ).one()

    paid_total = float(agg[0] or 0)
    paid_nov = float(agg[1] or 0)
    order_count = int(agg[2] or 0)
    customer_count = int(agg[3] or 0)

    orders_list = list_admin_orders(db=db, _=current) if can_orders else []
    counts = {"Delivered": 0, "Shipped": 0, "Processing": 0, "Pending": 0, "Cancelled": 0}
    if orders_list:
        for ord_out in orders_list:
            if ord_out.order_status in {"Delivered", "Confirmed"}:
                counts["Delivered"] += 1
            elif ord_out.order_status == "Shipped":
                counts["Shipped"] += 1
            elif ord_out.order_status == "Processing":
                counts["Processing"] += 1
            elif ord_out.order_status == "Cancelled":
                counts["Cancelled"] += 1
            else:
                counts["Pending"] += 1
        distribution = _build_order_distribution_counts(counts)
    else:
        distribution = get_dashboard_order_distribution(db=db, _=current)

    return {
        "overview": _build_overview_metrics(paid_total, order_count, customer_count),
        "revenue": _build_revenue_points(paid_nov) if can_reports else [],
        "order_distribution": distribution,
        "orders": orders_list,
    }


@router.get("/categories")
def list_admin_categories(
    _: AuthenticatedAdmin = Depends(require_permission("categories:read")),
) -> list[dict[str, object]]:
    return [
        {
            "id": "cat-men",
            "name": "Men",
            "slug": "men",
            "description": "220gsm organic cotton essential tees and 380gsm heavyweight fleece layers.",
            "status": "Active",
            "imageSrc": "/images/mens-tee-port.jpg",
            "updatedAt": "Nov 28, 2026",
        },
        {
            "id": "cat-women",
            "name": "Women",
            "slug": "women",
            "description": "Relaxed boxy-fit essential tees crafted from enzyme-washed organic cotton.",
            "status": "Active",
            "imageSrc": "/images/womens-tee-clay.jpg",
            "updatedAt": "Nov 28, 2026",
        },
        {
            "id": "cat-objects",
            "name": "Objects",
            "slug": "objects",
            "description": "FSC-certified American walnut desk trays, stoneware mugs, and waxed canvas totes.",
            "status": "Active",
            "imageSrc": "/images/object-walnut-set.jpg",
            "updatedAt": "Nov 28, 2026",
        },
    ]


@router.get("/customers")
def list_admin_customers(
    db: Session = Depends(get_db),
    _: AuthenticatedAdmin = Depends(require_permission("customers:read")),
) -> list[dict[str, object]]:
    customers = db.query(CustomerModel).order_by(CustomerModel.created_at.desc()).all()
    agg_rows = (
        db.query(
            OrderModel.customer_id,
            func.count(OrderModel.id),
            func.coalesce(
                func.sum(case((OrderModel.payment_status == "Paid", OrderModel.total_amount), else_=0)),
                0,
            ),
            func.max(OrderModel.created_at),
        )
        .group_by(OrderModel.customer_id)
        .all()
    )
    stats_by_cust = {
        cid: (int(cnt), float(spent or 0), last_dt)
        for cid, cnt, spent, last_dt in agg_rows
    }
    out: list[dict[str, object]] = []
    for cust in customers:
        order_count, spending, last_dt = stats_by_cust.get(cust.id, (0, 0.0, None))
        initials = "".join(p[0] for p in cust.full_name.split()[:2]).upper() or "CU"
        out.append(
            {
                "id": cust.id,
                "name": cust.full_name,
                "email": cust.email,
                "phone": cust.phone,
                "avatar": f"data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='72' height='72'%3E%3Crect width='72' height='72' rx='36' fill='%232799E8'/%3E%3Ctext x='50%25' y='53%25' dominant-baseline='middle' text-anchor='middle' fill='%23FFF' font-family='Inter,sans-serif' font-size='24' font-weight='600'%3E{initials}%3C/text%3E%3C/svg%3E",
                "location": f"{cust.city}, {cust.country}",
                "totalOrders": order_count,
                "totalSpending": round(spending, 2),
                "registeredAt": cust.created_at.strftime("%b %d, %Y") if cust.created_at else "Nov 28, 2026",
                "lastOrderAt": last_dt.strftime("%b %d, %Y") if last_dt else "Nov 28, 2026",
                "segment": "VIP" if order_count >= 3 else "Returning" if order_count >= 2 else "New",
            }
        )
    return out


@router.get("/reports/sales")
def get_admin_sales_report(
    db: Session = Depends(get_db),
    _: AuthenticatedAdmin = Depends(require_permission("reports:view")),
) -> dict[str, object]:
    total_revenue = float(
        db.query(func.coalesce(func.sum(PaymentModel.amount), 0))
        .filter(PaymentModel.payment_status == "Paid")
        .scalar()
        or 0
    )
    total_orders = db.query(func.count(OrderModel.id)).scalar() or 0
    return {
        "totalRevenue": round(204500 + total_revenue, 2),
        "totalOrders": 3573 + total_orders,
        "conversionRate": 3.84,
        "returningCustomerRate": 41.2,
        "dailyOrders": [
            {"day": "Mon", "orders": 42, "revenue": 2410},
            {"day": "Tue", "orders": 51, "revenue": 2980},
            {"day": "Wed", "orders": 48, "revenue": 2740},
            {"day": "Thu", "orders": 63, "revenue": 3690},
            {"day": "Fri", "orders": 74, "revenue": 4320},
            {"day": "Sat", "orders": 86, "revenue": 5110},
            {"day": "Sun", "orders": 68, "revenue": 3890},
        ],
        "bestSellingProducts": [
            {"sku": "KV-M-101", "name": "Men's Essential Tee (Port)", "category": "Men", "unitsSold": 482, "revenue": 14460},
            {"sku": "KV-M-109", "name": "Men's Heavyweight Crewneck (Deep Forest)", "category": "Men", "unitsSold": 294, "revenue": 24696},
            {"sku": "KV-W-113", "name": "Women's Essential Boxy Tee (Clay)", "category": "Women", "unitsSold": 368, "revenue": 11040},
        ],
        "customerGrowth": [
            {"month": "Jul", "newCustomers": 64, "totalCustomers": 590},
            {"month": "Aug", "newCustomers": 71, "totalCustomers": 642},
            {"month": "Sep", "newCustomers": 58, "totalCustomers": 688},
            {"month": "Oct", "newCustomers": 79, "totalCustomers": 744},
            {"month": "Nov", "newCustomers": 94, "totalCustomers": 805},
            {"month": "Dec", "newCustomers": 112, "totalCustomers": 856},
        ],
    }


@router.get("/users", response_model=list[AdminUserOut])
def list_admin_users(
    db: Session = Depends(get_db),
    _: AuthenticatedAdmin = Depends(require_permission("users:manage")),
) -> list[AdminUserOut]:
    users = (
        db.query(UserModel)
        .options(
            joinedload(UserModel.role)
            .joinedload(RoleModel.role_permissions)
            .joinedload(RolePermissionModel.permission)
        )
        .order_by(UserModel.created_at.desc())
        .all()
    )
    return [build_admin_user_out(db, user) for user in users]


@router.get("/roles", response_model=list[RoleOut])
def list_admin_roles(
    db: Session = Depends(get_db),
    _: AuthenticatedAdmin = Depends(require_permission("roles:manage")),
) -> list[RoleOut]:
    roles = (
        db.query(RoleModel)
        .options(joinedload(RoleModel.role_permissions).joinedload(RolePermissionModel.permission))
        .order_by(RoleModel.name.asc())
        .all()
    )
    return [
        RoleOut(
            id=role.id,
            name=role.name,
            description=role.description,
            permissions=sorted(
                rp.permission.name for rp in role.role_permissions if rp.permission is not None
            ),
        )
        for role in roles
    ]


@router.get("/invitations", response_model=list[AdminInvitationOut])
def list_admin_invitations(
    db: Session = Depends(get_db),
    _: AuthenticatedAdmin = Depends(require_permission("invitations:manage")),
) -> list[AdminInvitationOut]:
    invitations = (
        db.query(AdminInvitationModel)
        .options(joinedload(AdminInvitationModel.role))
        .order_by(AdminInvitationModel.created_at.desc())
        .all()
    )
    return [build_invitation_out(db, inv) for inv in invitations]


@router.post(
    "/invitations",
    response_model=CreateInvitationResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_admin_invitation(
    payload: CreateInvitationRequest,
    db: Session = Depends(get_db),
    current: AuthenticatedAdmin = Depends(require_permission("invitations:manage")),
    auth_service: AuthService = Depends(get_auth_service),
) -> CreateInvitationResponse:
    return auth_service.create_invitation(db, payload, created_by_user_id=current.user_id)


@router.put("/users/{user_id}/role", response_model=AdminUserOut)
def update_admin_user_role(
    user_id: str,
    payload: UpdateUserRoleRequest,
    db: Session = Depends(get_db),
    current: AuthenticatedAdmin = Depends(require_permission("users:manage")),
) -> AdminUserOut:
    target = db.get(UserModel, user_id)
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Administrator user not found.")
    next_role = db.query(RoleModel).filter(RoleModel.name == payload.role_name).first()
    if not next_role:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Role not found.")

    if target.id == current.user_id and payload.role_name != "SUPER_ADMIN":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You cannot demote your own active Super Admin role.",
        )

    target.role_id = next_role.id
    db.commit()
    db.refresh(target)
    auth_verification_cache.invalidate(user_id=target.id)
    return build_admin_user_out(db, target)


@router.put("/users/{user_id}/status", response_model=AdminUserOut)
def update_admin_user_status(
    user_id: str,
    payload: UpdateUserStatusRequest,
    db: Session = Depends(get_db),
    current: AuthenticatedAdmin = Depends(require_permission("users:manage")),
) -> AdminUserOut:
    target = db.get(UserModel, user_id)
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Administrator user not found.")
    if target.id == current.user_id and not payload.is_active:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You cannot deactivate your own active session.",
        )

    target.is_active = payload.is_active
    if not payload.is_active:
        db.query(AuthSessionModel).filter(
            AuthSessionModel.user_id == target.id,
            AuthSessionModel.revoked_at.is_(None),
        ).update({"revoked_at": utcnow()})
    else:
        target.failed_login_attempts = 0
        target.locked_until = None
    db.commit()
    db.refresh(target)
    auth_verification_cache.invalidate(user_id=target.id)
    return build_admin_user_out(db, target)
