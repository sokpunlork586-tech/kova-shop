from typing import Any
from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.orm import Session
from ..config import Settings, get_settings
from ..database import get_db
from ..models import OrderModel, PaymentMethodModel, PaymentModel
from ..schemas import (
    CheckoutOrderResponse,
    CheckoutRequest,
    InitializePaymentRequest,
    InitializePaymentResponse,
    OrderItemSummary,
    PaymentMethodOption,
    PaymentStatusResponse,
    RetryPaymentRequest,
    SandboxSimulateRequest,
)
from ..services.payment_service import PaymentService

router = APIRouter(prefix="/api", tags=["Checkout & Payments"])


def get_payment_service(settings: Settings = Depends(get_settings)) -> PaymentService:
    return PaymentService(settings)


@router.get("/payment-methods", response_model=list[PaymentMethodOption])
def list_payment_methods(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> list[PaymentMethodOption]:
    sandbox = not settings.has_live_aba_credentials or settings.aba_payway_sandbox_simulation
    methods = (
        db.query(PaymentMethodModel)
        .filter(PaymentMethodModel.enabled.is_(True))
        .order_by(PaymentMethodModel.sort_order.asc(), PaymentMethodModel.id.asc())
        .all()
    )
    return [
        PaymentMethodOption(
            id=m.id,  # type: ignore[arg-type]
            label=m.label,
            description=m.description,
            provider=m.provider,
            enabled=m.enabled,
            sandbox_mode=sandbox,
        )
        for m in methods
    ]


@router.post(
    "/checkout",
    response_model=CheckoutOrderResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_checkout(
    payload: CheckoutRequest,
    db: Session = Depends(get_db),
    service: PaymentService = Depends(get_payment_service),
) -> CheckoutOrderResponse:
    return service.create_checkout_order(db, payload)


@router.post("/payments/initialize", response_model=InitializePaymentResponse)
async def initialize_payment(
    payload: InitializePaymentRequest,
    db: Session = Depends(get_db),
    service: PaymentService = Depends(get_payment_service),
) -> InitializePaymentResponse:
    return await service.initialize_payment(db, payload)


@router.get("/payments/{payment_reference}/status", response_model=PaymentStatusResponse)
async def get_payment_status(
    payment_reference: str,
    db: Session = Depends(get_db),
    service: PaymentService = Depends(get_payment_service),
) -> PaymentStatusResponse:
    return await service.get_payment_status(db, payment_reference)


@router.post("/payments/{payment_reference}/retry", response_model=InitializePaymentResponse)
async def retry_payment(
    payment_reference: str,
    payload: RetryPaymentRequest | None = None,
    db: Session = Depends(get_db),
    service: PaymentService = Depends(get_payment_service),
) -> InitializePaymentResponse:
    return await service.retry_payment(
        db,
        payment_reference,
        payment_method=payload.payment_method if payload else None,
    )


@router.post("/payments/webhooks/aba")
async def aba_payway_webhook(
    request: Request,
    x_payway_hmac_sha512: str = Header(default="", alias="X-PayWay-HMAC-SHA512"),
    db: Session = Depends(get_db),
    service: PaymentService = Depends(get_payment_service),
) -> dict[str, Any]:
    try:
        body = await request.json()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid JSON webhook body.",
        ) from exc
    if not isinstance(body, dict):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Webhook payload must be a JSON object.",
        )
    return service.process_aba_webhook(db, body, x_payway_hmac_sha512)


@router.post("/payments/sandbox/complete")
def sandbox_simulate_payment(
    payload: SandboxSimulateRequest,
    db: Session = Depends(get_db),
    service: PaymentService = Depends(get_payment_service),
) -> dict[str, Any]:
    return service.simulate_sandbox_outcome(
        db,
        payment_reference=payload.payment_reference,
        outcome=payload.outcome,
        reason=payload.reason,
    )


@router.get("/orders/{order_number}", response_model=PaymentStatusResponse)
async def get_order_by_number(
    order_number: str,
    db: Session = Depends(get_db),
    service: PaymentService = Depends(get_payment_service),
) -> PaymentStatusResponse:
    order = db.query(OrderModel).filter(OrderModel.order_number == order_number).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")
    latest_payment = (
        db.query(PaymentModel)
        .filter(PaymentModel.order_id == order.id)
        .order_by(PaymentModel.created_at.desc())
        .first()
    )
    if not latest_payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment record missing.")
    return await service.get_payment_status(db, latest_payment.payment_reference)
