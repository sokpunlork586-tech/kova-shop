from abc import ABC, abstractmethod
from dataclasses import dataclass
from decimal import Decimal
from typing import Any


@dataclass
class GatewayInitInput:
    order_id: str
    order_number: str
    payment_reference: str
    transaction_id: str
    amount: Decimal
    shipping_fee: Decimal
    currency: str
    customer_first_name: str
    customer_last_name: str
    customer_email: str
    customer_phone: str
    payment_method: str
    items: list[dict[str, Any]]
    return_url: str
    cancel_url: str
    continue_success_url: str


@dataclass
class GatewayInitResult:
    provider: str
    checkout_url: str | None
    qr_payload: str | None
    gateway_endpoint: str | None
    form_fields: dict[str, str] | None
    sandbox_mode: bool


@dataclass
class GatewayStatusResult:
    provider_status: str  # "PAID" | "PENDING" | "PROCESSING" | "FAILED" | "EXPIRED"
    amount: Decimal | None = None
    currency: str | None = None
    failure_reason: str | None = None
    raw_payload: dict[str, Any] | None = None


class PaymentGateway(ABC):
    provider_name: str

    @abstractmethod
    async def initialize_payment(self, payload: GatewayInitInput) -> GatewayInitResult:
        raise NotImplementedError

    @abstractmethod
    async def check_transaction(self, transaction_id: str) -> GatewayStatusResult | None:
        raise NotImplementedError

    @abstractmethod
    def verify_webhook_signature(self, payload: dict[str, Any], signature_header: str) -> bool:
        raise NotImplementedError
