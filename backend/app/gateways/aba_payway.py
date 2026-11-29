import base64
import hashlib
import hmac
import json
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any
import httpx
from ..config import Settings
from .base import GatewayInitInput, GatewayInitResult, GatewayStatusResult, PaymentGateway


def _utc_req_time() -> str:
    return datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")


def compute_hmac_sha512_base64(message: str, secret_key: str) -> str:
    digest = hmac.new(
        secret_key.encode("utf-8"),
        message.encode("utf-8"),
        hashlib.sha512,
    ).digest()
    return base64.b64encode(digest).decode("utf-8")


def sign_aba_webhook_payload(payload: dict[str, Any], secret_key: str) -> str:
    """
    ABA PayWay webhook signature:
    Sort payload keys alphabetically ascending, concatenate values (JSON-encoding arrays/objects),
    then compute Base64(HMAC-SHA512(concatenated, secret_key)).
    """
    b4hash_parts: list[str] = []
    for key in sorted(payload.keys()):
        value = payload[key]
        if value is None:
            continue
        if isinstance(value, (dict, list)):
            b4hash_parts.append(json.dumps(value, separators=(",", ":"), ensure_ascii=False))
        else:
            b4hash_parts.append(str(value))
    return compute_hmac_sha512_base64("".join(b4hash_parts), secret_key)


class AbaPayWayGateway(PaymentGateway):
    """
    ABA PayWay integration following official PayWay API specifications:
      - Purchase: POST {base_url}/payments/purchase (multipart/form-data + HMAC-SHA512 hash)
      - Check Transaction: POST {base_url}/payments/check-transaction-2 (JSON + HMAC-SHA512 hash)
      - Webhook Verification: X-PayWay-HMAC-SHA512 header verification
    Falls back to signed Sandbox Simulation mode when merchant credentials are not configured.
    """

    provider_name = "aba_payway"

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def build_purchase_fields(self, data: GatewayInitInput) -> tuple[str, dict[str, str]]:
        req_time = _utc_req_time()
        merchant_id = self.settings.aba_payway_merchant_id.strip() or "SANDBOX_MERCHANT"
        amount_str = f"{data.amount:.2f}"
        shipping_str = f"{data.shipping_fee:.2f}"
        items_b64 = base64.b64encode(
            json.dumps(data.items, separators=(",", ":")).encode("utf-8")
        ).decode("utf-8")
        return_url_b64 = base64.b64encode(data.return_url.encode("utf-8")).decode("utf-8")
        payment_option = "abapay_khqr" if data.payment_method == "khqr" else "cards"
        txn_type = "purchase"
        lifetime = str(self.settings.aba_payway_payment_ttl_minutes)

        # Strict ABA PayWay Purchase concatenation order per official documentation
        ordered_fields = [
            req_time,
            merchant_id,
            data.transaction_id,
            amount_str,
            items_b64,
            shipping_str,
            data.customer_first_name,
            data.customer_last_name,
            data.customer_email,
            data.customer_phone,
            txn_type,
            payment_option,
            return_url_b64,
            data.cancel_url,
            data.continue_success_url,
            "",  # return_deeplink
            "",  # custom_fields
            "",  # payout
            "",  # additional_params
            lifetime,
        ]
        b4hash = "".join(ordered_fields)
        signature = compute_hmac_sha512_base64(
            b4hash, self.settings.effective_webhook_secret
        )

        form_fields = {
            "req_time": req_time,
            "merchant_id": merchant_id,
            "tran_id": data.transaction_id,
            "amount": amount_str,
            "items": items_b64,
            "shipping": shipping_str,
            "firstname": data.customer_first_name,
            "lastname": data.customer_last_name,
            "email": data.customer_email,
            "phone": data.customer_phone,
            "type": txn_type,
            "payment_option": payment_option,
            "return_url": return_url_b64,
            "cancel_url": data.cancel_url,
            "continue_success_url": data.continue_success_url,
            "lifetime": lifetime,
            "currency": data.currency,
            "hash": signature,
        }
        endpoint = f"{self.settings.aba_payway_base_url.rstrip('/')}/payments/purchase"
        return endpoint, form_fields

    async def initialize_payment(self, payload: GatewayInitInput) -> GatewayInitResult:
        endpoint, form_fields = self.build_purchase_fields(payload)
        qr_payload = (
            f"00020101021229300012aba.payway.kh0110{payload.transaction_id}"
            f"520456515303840540{payload.amount:.2f}5802KH5910KOVA STORE6304"
            if payload.payment_method == "khqr"
            else None
        )

        if self.settings.has_live_aba_credentials and not self.settings.aba_payway_sandbox_simulation:
            try:
                async with httpx.AsyncClient(timeout=15.0) as client:
                    response = await client.post(endpoint, data=form_fields)
                if response.is_success:
                    body = response.json()
                    return GatewayInitResult(
                        provider=self.provider_name,
                        checkout_url=body.get("checkout_url") or body.get("abapay_deeplink"),
                        qr_payload=body.get("qrString") or qr_payload,
                        gateway_endpoint=endpoint,
                        form_fields=form_fields,
                        sandbox_mode=False,
                    )
            except httpx.HTTPError:
                pass

        # Sandbox-ready flow when live merchant credentials are not configured
        sandbox_url = (
            f"{self.settings.frontend_base_url.rstrip('/')}/#/sandbox-payway"
            f"?ref={payload.payment_reference}"
        )
        return GatewayInitResult(
            provider=self.provider_name,
            checkout_url=sandbox_url,
            qr_payload=qr_payload,
            gateway_endpoint=endpoint,
            form_fields=form_fields,
            sandbox_mode=True,
        )

    async def check_transaction(self, transaction_id: str) -> GatewayStatusResult | None:
        if not self.settings.has_live_aba_credentials or self.settings.aba_payway_sandbox_simulation:
            return None

        req_time = _utc_req_time()
        merchant_id = self.settings.aba_payway_merchant_id.strip()
        b4hash = f"{req_time}{merchant_id}{transaction_id}"
        signature = compute_hmac_sha512_base64(b4hash, self.settings.aba_payway_api_key.strip())
        endpoint = f"{self.settings.aba_payway_base_url.rstrip('/')}/payments/check-transaction-2"

        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                response = await client.post(
                    endpoint,
                    json={
                        "req_time": req_time,
                        "merchant_id": merchant_id,
                        "tran_id": transaction_id,
                        "hash": signature,
                    },
                )
            if not response.is_success:
                return None
            data = response.json()
            raw_status = str(
                data.get("data", {}).get("payment_status")
                or data.get("payment_status")
                or ""
            ).upper()
            mapped = {
                "APPROVED": "PAID",
                "COMPLETED": "PAID",
                "PENDING": "PENDING",
                "PRE-AUTH": "PROCESSING",
                "DECLINED": "FAILED",
                "FAILED": "FAILED",
                "CANCELLED": "FAILED",
                "EXPIRED": "EXPIRED",
            }.get(raw_status, "PENDING")
            total_raw = data.get("data", {}).get("total_amount") or data.get("amount")
            return GatewayStatusResult(
                provider_status=mapped,
                amount=Decimal(str(total_raw)) if total_raw is not None else None,
                currency=str(data.get("data", {}).get("payment_currency") or "USD"),
                raw_payload=data,
            )
        except httpx.HTTPError:
            return None

    def verify_webhook_signature(self, payload: dict[str, Any], signature_header: str) -> bool:
        if not signature_header:
            return False
        expected = sign_aba_webhook_payload(payload, self.settings.effective_webhook_secret)
        return hmac.compare_digest(expected, signature_header.strip())


class CashOnDeliveryGateway(PaymentGateway):
    provider_name = "cod"

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    async def initialize_payment(self, payload: GatewayInitInput) -> GatewayInitResult:
        return GatewayInitResult(
            provider=self.provider_name,
            checkout_url=f"{self.settings.frontend_base_url.rstrip('/')}/#/payment/pending?ref={payload.payment_reference}",
            qr_payload=None,
            gateway_endpoint=None,
            form_fields=None,
            sandbox_mode=not self.settings.has_live_aba_credentials,
        )

    async def check_transaction(self, transaction_id: str) -> GatewayStatusResult | None:
        return None

    def verify_webhook_signature(self, payload: dict[str, Any], signature_header: str) -> bool:
        return False
