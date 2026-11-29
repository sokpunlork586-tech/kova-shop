import json
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from ..config import Settings
from ..gateways.aba_payway import AbaPayWayGateway, CashOnDeliveryGateway, sign_aba_webhook_payload
from ..gateways.base import GatewayInitInput, PaymentGateway
from ..models import (
    AdminNotificationModel,
    CustomerModel,
    OrderItemModel,
    OrderModel,
    PaymentEventModel,
    PaymentModel,
    ProductModel,
)
from ..schemas import (
    CheckoutOrderResponse,
    CheckoutRequest,
    InitializePaymentRequest,
    InitializePaymentResponse,
    OrderItemSummary,
    PaymentStatusResponse,
    RefundPaymentRequest,
)

FREE_SHIPPING_THRESHOLD = Decimal("75.00")
FLAT_SHIPPING_RATE = Decimal("8.00")
VALID_PROMO_RATES: dict[str, Decimal] = {
    "KOVA10": Decimal("0.10"),
    "STUDIO15": Decimal("0.15"),
}


def _money(value: Decimal) -> Decimal:
    return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _ensure_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


def _split_name(full_name: str) -> tuple[str, str]:
    parts = full_name.strip().split()
    if len(parts) <= 1:
        return (parts[0] if parts else "Customer", "Guest")
    return (parts[0], " ".join(parts[1:]))


class PaymentService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.aba_gateway = AbaPayWayGateway(settings)
        self.cod_gateway = CashOnDeliveryGateway(settings)

    def get_gateway(self, payment_method: str) -> PaymentGateway:
        if payment_method == "cod":
            return self.cod_gateway
        return self.aba_gateway

    def _payment_expiry(self, payment_method: str) -> datetime | None:
        """Return gateway expiry timestamp for online methods; COD does not auto-expire."""
        if payment_method == "cod":
            return None
        return _utcnow() + timedelta(minutes=self.settings.aba_payway_payment_ttl_minutes)

    def create_checkout_order(self, db: Session, payload: CheckoutRequest) -> CheckoutOrderResponse:
        if "@" not in payload.email:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="A valid email address is required.",
            )

        # Resolve products and calculate authoritative totals exclusively on the backend
        subtotal = Decimal("0.00")
        resolved_items: list[tuple[ProductModel, str, int, Decimal, Decimal]] = []

        for req_item in payload.items:
            product = db.get(ProductModel, req_item.product_id)
            if not product or not product.is_active:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Product '{req_item.product_id}' is unavailable.",
                )
            if product.stock < req_item.quantity:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Insufficient stock for '{product.name}' ({product.stock} available).",
                )
            unit_price = _money(Decimal(str(product.unit_price)))
            line_total = _money(unit_price * req_item.quantity)
            subtotal += line_total
            resolved_items.append((product, req_item.size, req_item.quantity, unit_price, line_total))

        subtotal = _money(subtotal)
        discount = Decimal("0.00")
        normalized_promo = (payload.promo_code or "").strip().upper() or None
        if normalized_promo:
            rate = VALID_PROMO_RATES.get(normalized_promo)
            if rate is None:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=f"Promo code '{normalized_promo}' is not valid.",
                )
            discount = _money(subtotal * rate)

        discounted_subtotal = max(Decimal("0.00"), subtotal - discount)
        shipping_fee = (
            Decimal("0.00")
            if discounted_subtotal == Decimal("0.00") or discounted_subtotal >= FREE_SHIPPING_THRESHOLD
            else FLAT_SHIPPING_RATE
        )
        total_amount = _money(discounted_subtotal + shipping_fee)

        # Upsert customer
        normalized_email = payload.email.strip().lower()
        customer = db.query(CustomerModel).filter(CustomerModel.email == normalized_email).first()
        if not customer:
            customer = CustomerModel(
                id=f"cust-{uuid.uuid4().hex[:10]}",
                full_name=payload.full_name.strip(),
                email=normalized_email,
                phone=payload.phone.strip(),
                address=payload.address.strip(),
                city=payload.city.strip(),
                province=payload.province.strip(),
                postal_code=payload.postal_code.strip(),
                country=payload.country.strip(),
            )
            db.add(customer)
        else:
            customer.full_name = payload.full_name.strip()
            customer.phone = payload.phone.strip()
            customer.address = payload.address.strip()
            customer.city = payload.city.strip()
            customer.province = payload.province.strip()
            customer.postal_code = payload.postal_code.strip()
            customer.country = payload.country.strip()
        db.flush()

        order_id = f"ord-{uuid.uuid4().hex[:12]}"
        order_number = f"KV-{uuid.uuid4().int % 900000 + 100000}"
        payment_id = f"pay-{uuid.uuid4().hex[:12]}"
        payment_reference = f"PAY-{uuid.uuid4().hex[:10].upper()}"
        transaction_id = f"ABA-{uuid.uuid4().hex[:12].upper()}"

        order = OrderModel(
            id=order_id,
            order_number=order_number,
            customer_id=customer.id,
            customer_name=payload.full_name.strip(),
            customer_email=normalized_email,
            customer_phone=payload.phone.strip(),
            shipping_address=payload.address.strip(),
            shipping_city=payload.city.strip(),
            shipping_province=payload.province.strip(),
            shipping_postal_code=payload.postal_code.strip(),
            shipping_country=payload.country.strip(),
            subtotal=subtotal,
            shipping_fee=shipping_fee,
            discount=discount,
            total_amount=total_amount,
            currency="USD",
            payment_status="Pending",
            order_status="Pending Payment",
            inventory_deducted=False,
            promo_code=normalized_promo,
        )
        db.add(order)
        db.flush()

        item_summaries: list[OrderItemSummary] = []
        for idx, (product, size, qty, unit_price, line_total) in enumerate(resolved_items):
            db.add(
                OrderItemModel(
                    id=f"oi-{order_id}-{idx}",
                    order_id=order_id,
                    product_id=product.id,
                    product_name=product.name,
                    color_name=product.color_name,
                    size=size,
                    quantity=qty,
                    unit_price=unit_price,
                    line_total=line_total,
                    image_src=product.image_src,
                )
            )
            item_summaries.append(
                OrderItemSummary(
                    product_id=product.id,
                    product_name=product.name,
                    color_name=product.color_name,
                    size=size,
                    quantity=qty,
                    unit_price=float(unit_price),
                    line_total=float(line_total),
                    image_src=product.image_src,
                )
            )

        provider = "cod" if payload.payment_method == "cod" else "aba_payway"
        expires_at = self._payment_expiry(payload.payment_method)
        payment = PaymentModel(
            id=payment_id,
            order_id=order_id,
            payment_reference=payment_reference,
            transaction_id=transaction_id,
            payment_provider=provider,
            payment_method=payload.payment_method,
            amount=total_amount,
            currency="USD",
            payment_status="Pending",
            expires_at=expires_at,
        )
        db.add(payment)
        db.flush()

        db.add(
            PaymentEventModel(
                id=f"evt-{uuid.uuid4().hex[:12]}",
                payment_id=payment_id,
                event_type="payment.created",
                provider_event_id=f"init_{payment_reference}",
                event_payload=json.dumps(
                    {
                        "order_number": order_number,
                        "amount": float(total_amount),
                        "currency": "USD",
                        "payment_method": payload.payment_method,
                    }
                ),
            )
        )
        db.commit()
        db.refresh(order)

        return CheckoutOrderResponse(
            order_id=order.id,
            order_number=order.order_number,
            order_status="Pending Payment",
            payment_status="Pending",
            payment_reference=payment_reference,
            transaction_id=transaction_id,
            payment_method=payload.payment_method,
            subtotal=float(subtotal),
            shipping_fee=float(shipping_fee),
            discount=float(discount),
            total_amount=float(total_amount),
            currency="USD",
            items=item_summaries,
            created_at=order.created_at,
        )

    async def initialize_payment(
        self, db: Session, req: InitializePaymentRequest
    ) -> InitializePaymentResponse:
        payment = (
            db.query(PaymentModel)
            .filter(PaymentModel.payment_reference == req.payment_reference)
            .first()
        )
        if not payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment reference not found.",
            )
        order = db.get(OrderModel, payment.order_id)
        if not order:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

        if payment.payment_status == "Paid":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This payment has already been verified and paid.",
            )

        expires_at = _ensure_utc(payment.expires_at)
        if payment.payment_status == "Expired" or (
            expires_at
            and expires_at < _utcnow()
            and payment.payment_status in {"Pending", "Processing"}
        ):
            payment.payment_status = "Expired"
            order.payment_status = "Expired"
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_410_GONE,
                detail="Payment session expired. Please retry payment to generate a new session.",
            )

        if req.payment_method:
            payment.payment_method = req.payment_method
            payment.payment_provider = "cod" if req.payment_method == "cod" else "aba_payway"

        gateway = self.get_gateway(payment.payment_method)
        first_name, last_name = _split_name(order.customer_name)
        frontend_base = self.settings.frontend_base_url.rstrip("/")
        return_url = req.return_url or f"{frontend_base}/#/payment/pending?ref={payment.payment_reference}"
        cancel_url = f"{frontend_base}/#/payment/failed?ref={payment.payment_reference}"
        success_url = f"{frontend_base}/#/payment/success?ref={payment.payment_reference}"

        gateway_items = [
            {
                "name": item.product_name,
                "quantity": item.quantity,
                "price": float(item.unit_price),
            }
            for item in order.items
        ]

        init_result = await gateway.initialize_payment(
            GatewayInitInput(
                order_id=order.id,
                order_number=order.order_number,
                payment_reference=payment.payment_reference,
                transaction_id=payment.transaction_id,
                amount=Decimal(str(payment.amount)),
                shipping_fee=Decimal(str(order.shipping_fee)),
                currency=payment.currency,
                customer_first_name=first_name,
                customer_last_name=last_name,
                customer_email=order.customer_email,
                customer_phone=order.customer_phone,
                payment_method=payment.payment_method,
                items=gateway_items,
                return_url=return_url,
                cancel_url=cancel_url,
                continue_success_url=success_url,
            )
        )

        payment.checkout_url = init_result.checkout_url
        payment.qr_payload = init_result.qr_payload
        payment.payment_status = "Processing" if payment.payment_method != "cod" else "Pending"
        order.payment_status = payment.payment_status

        db.add(
            PaymentEventModel(
                id=f"evt-{uuid.uuid4().hex[:12]}",
                payment_id=payment.id,
                event_type="payment.initialized",
                provider_event_id=f"gateway_init_{payment.transaction_id}",
                event_payload=json.dumps(
                    {
                        "provider": init_result.provider,
                        "method": payment.payment_method,
                        "sandbox_mode": init_result.sandbox_mode,
                        "checkout_url": init_result.checkout_url,
                    }
                ),
            )
        )
        db.commit()
        db.refresh(payment)

        return InitializePaymentResponse(
            payment_reference=payment.payment_reference,
            transaction_id=payment.transaction_id,
            order_id=order.id,
            order_number=order.order_number,
            payment_provider=payment.payment_provider,
            payment_method=payment.payment_method,
            payment_status=payment.payment_status,  # type: ignore[arg-type]
            amount=float(payment.amount),
            currency=payment.currency,
            checkout_url=payment.checkout_url,
            qr_payload=payment.qr_payload,
            gateway_form_fields=init_result.form_fields,
            gateway_endpoint=init_result.gateway_endpoint,
            sandbox_mode=init_result.sandbox_mode,
            expires_at=payment.expires_at,
        )

    def _apply_verified_paid_transition(
        self,
        db: Session,
        payment: PaymentModel,
        order: OrderModel,
        paid_at: datetime | None = None,
    ) -> None:
        payment.payment_status = "Paid"
        payment.failure_reason = None
        payment.paid_at = paid_at or _utcnow()

        order.payment_status = "Paid"
        if order.order_status == "Pending Payment":
            order.order_status = "Confirmed"

        # Deduct inventory strictly once across callbacks / retries
        if not order.inventory_deducted:
            for item in order.items:
                product = db.get(ProductModel, item.product_id)
                if product:
                    if product.stock < item.quantity:
                        raise HTTPException(
                            status_code=status.HTTP_409_CONFLICT,
                            detail=f"Stock exhausted for {product.name} during verification.",
                        )
                    product.stock -= item.quantity
            order.inventory_deducted = True

        db.add(
            AdminNotificationModel(
                id=f"notif-{uuid.uuid4().hex[:10]}",
                title=f"Verified payment received for Order #{order.order_number}",
                message=(
                    f"{order.customer_name} paid ${float(payment.amount):.2f} {payment.currency} "
                    f"via {payment.payment_method} ({payment.transaction_id})."
                ),
                target_section="payments",
                tone="success",
                read=False,
            )
        )

    def process_aba_webhook(
        self,
        db: Session,
        payload: dict[str, Any],
        signature_header: str,
    ) -> dict[str, Any]:
        if not self.aba_gateway.verify_webhook_signature(payload, signature_header):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid ABA PayWay webhook signature.",
            )

        tran_id = str(payload.get("tran_id") or "").strip()
        if not tran_id:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Missing tran_id in webhook payload.",
            )

        payment = (
            db.query(PaymentModel).filter(PaymentModel.transaction_id == tran_id).first()
        )
        if not payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Unknown transaction_id '{tran_id}'.",
            )
        order = db.get(OrderModel, payment.order_id)
        if not order:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

        provider_event_id = str(
            payload.get("event_id")
            or f"{tran_id}_{payload.get('status')}_{payload.get('apv', '')}"
        )

        # Idempotency check: ignore duplicate callbacks cleanly
        existing_event = (
            db.query(PaymentEventModel)
            .filter(
                PaymentEventModel.payment_id == payment.id,
                PaymentEventModel.provider_event_id == provider_event_id,
            )
            .first()
        )
        if existing_event:
            return {
                "ok": True,
                "idempotent_replay": True,
                "payment_status": payment.payment_status,
                "order_status": order.order_status,
            }

        # Verify payment amount & currency before trusting any status transition
        raw_amount = payload.get("amount")
        raw_currency = str(payload.get("currency") or "").upper()
        if raw_amount is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Missing payment amount in webhook payload.",
            )
        try:
            callback_amount = _money(Decimal(str(raw_amount)))
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Malformed payment amount in webhook payload.",
            ) from exc

        expected_amount = _money(Decimal(str(payment.amount)))
        if callback_amount != expected_amount:
            db.add(
                PaymentEventModel(
                    id=f"evt-{uuid.uuid4().hex[:12]}",
                    payment_id=payment.id,
                    event_type="webhook.amount_mismatch",
                    provider_event_id=f"mismatch_amt_{provider_event_id}",
                    event_payload=json.dumps(payload),
                )
            )
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Payment amount mismatch: expected {expected_amount:.2f}, "
                    f"received {callback_amount:.2f}."
                ),
            )

        if raw_currency != payment.currency.upper():
            db.add(
                PaymentEventModel(
                    id=f"evt-{uuid.uuid4().hex[:12]}",
                    payment_id=payment.id,
                    event_type="webhook.currency_mismatch",
                    provider_event_id=f"mismatch_cur_{provider_event_id}",
                    event_payload=json.dumps(payload),
                )
            )
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Payment currency mismatch: expected {payment.currency}, "
                    f"received {raw_currency}."
                ),
            )

        raw_status = str(payload.get("status") or "").strip().upper()
        # ABA PayWay status "0" or "APPROVED" or "PAID" indicates approved settlement
        if raw_status in {"0", "APPROVED", "PAID", "COMPLETED"}:
            if payment.payment_status == "Paid":
                return {
                    "ok": True,
                    "idempotent_replay": True,
                    "payment_status": payment.payment_status,
                    "order_status": order.order_status,
                }
            self._apply_verified_paid_transition(db, payment, order)
            event_type = "webhook.payment_paid"
        elif raw_status in {"EXPIRED"}:
            if payment.payment_status != "Paid":
                payment.payment_status = "Expired"
                payment.failure_reason = "Payment window expired before completion."
                order.payment_status = "Expired"
            event_type = "webhook.payment_expired"
        elif raw_status in {"PENDING", "PROCESSING"}:
            if payment.payment_status != "Paid":
                payment.payment_status = "Processing"
                order.payment_status = "Processing"
            event_type = "webhook.payment_processing"
        else:
            if payment.payment_status != "Paid":
                payment.payment_status = "Failed"
                payment.failure_reason = str(
                    payload.get("reason") or "Payment declined by gateway."
                )
                order.payment_status = "Failed"
            event_type = "webhook.payment_failed"

        db.add(
            PaymentEventModel(
                id=f"evt-{uuid.uuid4().hex[:12]}",
                payment_id=payment.id,
                event_type=event_type,
                provider_event_id=provider_event_id,
                event_payload=json.dumps(payload),
            )
        )
        db.commit()
        db.refresh(payment)
        db.refresh(order)

        return {
            "ok": True,
            "idempotent_replay": False,
            "payment_status": payment.payment_status,
            "order_status": order.order_status,
        }

    def simulate_sandbox_outcome(
        self, db: Session, payment_reference: str, outcome: str, reason: str | None = None
    ) -> dict[str, Any]:
        if not self.settings.aba_payway_sandbox_simulation:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Sandbox simulation is disabled.",
            )
        payment = (
            db.query(PaymentModel)
            .filter(PaymentModel.payment_reference == payment_reference)
            .first()
        )
        if not payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment reference not found.",
            )

        status_map = {
            "paid": "APPROVED",
            "failed": "DECLINED",
            "expired": "EXPIRED",
            "processing": "PROCESSING",
        }
        payload: dict[str, Any] = {
            "tran_id": payment.transaction_id,
            "status": status_map[outcome],
            "amount": f"{float(payment.amount):.2f}",
            "currency": payment.currency,
            "event_id": f"sim_{payment.transaction_id}_{outcome}_{uuid.uuid4().hex[:6]}",
        }
        if reason:
            payload["reason"] = reason

        signature = sign_aba_webhook_payload(payload, self.settings.effective_webhook_secret)
        return self.process_aba_webhook(db, payload, signature)

    async def get_payment_status(
        self, db: Session, payment_reference: str
    ) -> PaymentStatusResponse:
        payment = (
            db.query(PaymentModel)
            .filter(PaymentModel.payment_reference == payment_reference)
            .first()
        )
        if not payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment reference not found.",
            )
        order = db.get(OrderModel, payment.order_id)
        if not order:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

        expires_at = _ensure_utc(payment.expires_at)
        if (
            payment.payment_method != "cod"
            and payment.payment_status in {"Pending", "Processing"}
            and expires_at
            and expires_at < _utcnow()
        ):
            payment.payment_status = "Expired"
            payment.failure_reason = "Payment window expired."
            order.payment_status = "Expired"
            db.commit()
            db.refresh(payment)
            db.refresh(order)

        # Authoritative check against ABA PayWay check-transaction-2 when live credentials exist
        if payment.payment_status in {"Pending", "Processing"} and payment.payment_provider == "aba_payway":
            gateway_status = await self.aba_gateway.check_transaction(payment.transaction_id)
            if gateway_status:
                if (
                    gateway_status.provider_status == "PAID"
                    and gateway_status.amount is not None
                    and _money(gateway_status.amount) == _money(Decimal(str(payment.amount)))
                    and (gateway_status.currency or payment.currency).upper() == payment.currency.upper()
                ):
                    self._apply_verified_paid_transition(db, payment, order)
                    db.commit()
                elif gateway_status.provider_status == "FAILED":
                    payment.payment_status = "Failed"
                    payment.failure_reason = gateway_status.failure_reason or "Payment declined."
                    order.payment_status = "Failed"
                    db.commit()
                elif gateway_status.provider_status == "EXPIRED":
                    payment.payment_status = "Expired"
                    order.payment_status = "Expired"
                    db.commit()

        return PaymentStatusResponse(
            payment_id=payment.id,
            payment_reference=payment.payment_reference,
            transaction_id=payment.transaction_id,
            order_id=order.id,
            order_number=order.order_number,
            customer_name=order.customer_name,
            customer_email=order.customer_email,
            payment_provider=payment.payment_provider,
            payment_method=payment.payment_method,
            payment_status=payment.payment_status,  # type: ignore[arg-type]
            order_status=order.order_status,  # type: ignore[arg-type]
            amount=float(payment.amount),
            refunded_amount=float(payment.refunded_amount),
            currency=payment.currency,
            failure_reason=payment.failure_reason,
            checkout_url=payment.checkout_url,
            qr_payload=payment.qr_payload,
            paid_at=payment.paid_at,
            expires_at=payment.expires_at,
            created_at=payment.created_at,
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
            sandbox_mode=not self.settings.has_live_aba_credentials
            or self.settings.aba_payway_sandbox_simulation,
        )

    async def retry_payment(
        self, db: Session, payment_reference: str, payment_method: str | None = None
    ) -> InitializePaymentResponse:
        existing_payment = (
            db.query(PaymentModel)
            .filter(PaymentModel.payment_reference == payment_reference)
            .first()
        )
        if not existing_payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment reference not found.",
            )
        order = db.get(OrderModel, existing_payment.order_id)
        if not order:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

        if existing_payment.payment_status == "Paid" or order.payment_status == "Paid":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Order is already paid.",
            )
        if order.order_status == "Cancelled":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot retry payment for a cancelled order.",
            )

        # Validate current product stock before issuing a fresh transaction attempt
        for item in order.items:
            prod = db.get(ProductModel, item.product_id)
            if not prod or prod.stock < item.quantity:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Insufficient stock for {item.product_name}.",
                )

        next_method = payment_method or existing_payment.payment_method
        new_reference = f"PAY-{uuid.uuid4().hex[:10].upper()}"
        new_txn_id = f"ABA-{uuid.uuid4().hex[:12].upper()}"

        retry_payment = PaymentModel(
            id=f"pay-{uuid.uuid4().hex[:12]}",
            order_id=order.id,
            payment_reference=new_reference,
            transaction_id=new_txn_id,
            payment_provider="cod" if next_method == "cod" else "aba_payway",
            payment_method=next_method,
            amount=order.total_amount,
            currency=order.currency,
            payment_status="Pending",
            expires_at=self._payment_expiry(next_method),
        )
        db.add(retry_payment)
        order.payment_status = "Pending"
        db.flush()

        db.add(
            PaymentEventModel(
                id=f"evt-{uuid.uuid4().hex[:12]}",
                payment_id=retry_payment.id,
                event_type="payment.retry_created",
                provider_event_id=f"retry_from_{payment_reference}",
                event_payload=json.dumps({"previous_reference": payment_reference}),
            )
        )
        db.commit()

        return await self.initialize_payment(
            db,
            InitializePaymentRequest(
                payment_reference=new_reference,
                payment_method=next_method,  # type: ignore[arg-type]
            ),
        )

    def refund_payment(
        self, db: Session, payment_id: str, req: RefundPaymentRequest
    ) -> PaymentModel:
        payment = db.get(PaymentModel, payment_id)
        if not payment:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found.")
        order = db.get(OrderModel, payment.order_id)
        if not order:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

        if payment.payment_status not in {"Paid", "Partially Refunded"}:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only verified Paid or Partially Refunded payments can be refunded.",
            )

        refund_amount = _money(Decimal(str(req.amount)))
        paid_amount = _money(Decimal(str(payment.amount)))
        already_refunded = _money(Decimal(str(payment.refunded_amount)))
        remaining = paid_amount - already_refunded

        if refund_amount > remaining:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Refund amount exceeds remaining refundable balance (${remaining:.2f}).",
            )

        new_refunded = _money(already_refunded + refund_amount)
        payment.refunded_amount = new_refunded
        payment.payment_status = (
            "Refunded" if new_refunded >= paid_amount else "Partially Refunded"
        )
        order.payment_status = payment.payment_status

        db.add(
            PaymentEventModel(
                id=f"evt-{uuid.uuid4().hex[:12]}",
                payment_id=payment.id,
                event_type="payment.refunded",
                provider_event_id=f"refund_{payment.id}_{uuid.uuid4().hex[:8]}",
                event_payload=json.dumps(
                    {
                        "refund_amount": float(refund_amount),
                        "total_refunded": float(new_refunded),
                        "reason": req.reason,
                    }
                ),
            )
        )
        db.commit()
        db.refresh(payment)
        return payment
