from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

PaymentStatus = Literal[
    "Pending",
    "Processing",
    "Paid",
    "Failed",
    "Expired",
    "Refunded",
    "Partially Refunded",
]

OrderStatus = Literal[
    "Pending Payment",
    "Confirmed",
    "Processing",
    "Shipped",
    "Delivered",
    "Cancelled",
    "Returned",
]

PaymentMethodType = Literal["aba_payway", "khqr", "cod"]


class PaymentMethodOption(BaseModel):
    id: PaymentMethodType
    label: str
    description: str
    provider: str
    enabled: bool
    sandbox_mode: bool


class CheckoutItemInput(BaseModel):
    product_id: str = Field(min_length=1, max_length=80)
    size: str = Field(min_length=1, max_length=24)
    quantity: int = Field(ge=1, le=20)


class CheckoutRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=180)
    phone: str = Field(min_length=6, max_length=40)
    address: str = Field(min_length=3, max_length=255)
    city: str = Field(min_length=2, max_length=100)
    province: str = Field(min_length=2, max_length=100)
    postal_code: str = Field(min_length=2, max_length=32)
    country: str = Field(default="Cambodia", max_length=80)
    payment_method: PaymentMethodType = "aba_payway"
    promo_code: str | None = Field(default=None, max_length=40)
    items: list[CheckoutItemInput] = Field(min_length=1)


class OrderItemSummary(BaseModel):
    product_id: str
    product_name: str
    color_name: str
    size: str
    quantity: int
    unit_price: float
    line_total: float
    image_src: str


class CheckoutOrderResponse(BaseModel):
    order_id: str
    order_number: str
    order_status: OrderStatus
    payment_status: PaymentStatus
    payment_reference: str
    transaction_id: str
    payment_method: PaymentMethodType
    subtotal: float
    shipping_fee: float
    discount: float
    total_amount: float
    currency: str
    items: list[OrderItemSummary]
    created_at: datetime


class InitializePaymentRequest(BaseModel):
    payment_reference: str = Field(min_length=4, max_length=64)
    payment_method: PaymentMethodType | None = None
    return_url: str | None = None


class InitializePaymentResponse(BaseModel):
    payment_reference: str
    transaction_id: str
    order_id: str
    order_number: str
    payment_provider: str
    payment_method: str
    payment_status: PaymentStatus
    amount: float
    currency: str
    checkout_url: str | None = None
    qr_payload: str | None = None
    gateway_form_fields: dict[str, str] | None = None
    gateway_endpoint: str | None = None
    sandbox_mode: bool
    expires_at: datetime | None = None


class PaymentStatusResponse(BaseModel):
    payment_id: str
    payment_reference: str
    transaction_id: str
    order_id: str
    order_number: str
    customer_name: str
    customer_email: str
    payment_provider: str
    payment_method: str
    payment_status: PaymentStatus
    order_status: OrderStatus
    amount: float
    refunded_amount: float
    currency: str
    failure_reason: str | None = None
    checkout_url: str | None = None
    qr_payload: str | None = None
    paid_at: datetime | None = None
    expires_at: datetime | None = None
    created_at: datetime
    items: list[OrderItemSummary]
    sandbox_mode: bool


class RetryPaymentRequest(BaseModel):
    payment_method: PaymentMethodType | None = None


class SandboxSimulateRequest(BaseModel):
    payment_reference: str
    outcome: Literal["paid", "failed", "expired", "processing"]
    reason: str | None = None


class PaymentEventOut(BaseModel):
    id: str
    event_type: str
    provider_event_id: str
    event_payload: str
    processed_at: datetime


class AdminPaymentOut(BaseModel):
    id: str
    order_id: str
    order_number: str
    customer_name: str
    customer_email: str
    payment_reference: str
    transaction_id: str
    payment_provider: str
    payment_method: str
    amount: float
    refunded_amount: float
    currency: str
    payment_status: PaymentStatus
    order_status: OrderStatus
    failure_reason: str | None = None
    paid_at: datetime | None = None
    created_at: datetime


class AdminPaymentDetailOut(AdminPaymentOut):
    events: list[PaymentEventOut]
    items: list[OrderItemSummary]


class AdminPaymentKpis(BaseModel):
    total_payments: int
    total_revenue: float
    pending_payments: int
    failed_payments: int
    refunded_payments: int


class AdminPaymentsListResponse(BaseModel):
    kpis: AdminPaymentKpis
    payments: list[AdminPaymentOut]


class RefundPaymentRequest(BaseModel):
    amount: float = Field(gt=0)
    reason: str = Field(min_length=3, max_length=255)


class AdminOrderOut(BaseModel):
    id: str
    order_number: str
    customer_id: str
    customer_name: str
    customer_email: str
    customer_phone: str
    product_summary: str
    items: list[OrderItemSummary]
    subtotal: float
    shipping_fee: float
    discount: float
    total_amount: float
    currency: str
    payment_status: PaymentStatus
    order_status: OrderStatus
    shipping_address: str
    paid_at: datetime | None = None
    created_at: datetime


class UpdateAdminOrderStatusRequest(BaseModel):
    order_status: OrderStatus


class AdminNotificationOut(BaseModel):
    id: str
    title: str
    message: str
    target_section: str
    tone: str
    read: bool
    created_at: datetime


AdminRoleName = Literal["SUPER_ADMIN", "ADMIN", "STAFF", "USER"]


class PermissionOut(BaseModel):
    id: str
    name: str
    description: str


class RoleOut(BaseModel):
    id: str
    name: str
    description: str
    permissions: list[str]


class AdminUserOut(BaseModel):
    id: str
    full_name: str
    email: str
    phone: str | None = None
    role: str
    role_id: str
    permissions: list[str]
    is_active: bool
    is_verified: bool
    last_login_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class AuthLoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=180)
    password: str = Field(min_length=1, max_length=128)
    remember_me: bool = False


class AuthRegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=180)
    phone: str | None = Field(default=None, max_length=40)
    password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)
    invitation_code: str = Field(min_length=8, max_length=128)


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    csrf_token: str
    user: AdminUserOut


class AuthRefreshRequest(BaseModel):
    refresh_token: str | None = None


class ForgotPasswordRequest(BaseModel):
    email: str = Field(min_length=5, max_length=180)


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=8, max_length=200)
    new_password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)


class UpdateProfileRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=40)


class CreateInvitationRequest(BaseModel):
    email: str = Field(min_length=5, max_length=180)
    role_name: AdminRoleName = "STAFF"
    expires_in_hours: int = Field(default=48, ge=1, le=336)


class AdminInvitationOut(BaseModel):
    id: str
    email: str
    role_name: str
    role_id: str
    expires_at: datetime
    used_at: datetime | None = None
    created_by: str | None = None
    created_at: datetime
    status: Literal["Pending", "Used", "Expired"]


class CreateInvitationResponse(AdminInvitationOut):
    invitation_code: str


class UpdateUserRoleRequest(BaseModel):
    role_name: AdminRoleName


class UpdateUserStatusRequest(BaseModel):
    is_active: bool


class AuthSessionOut(BaseModel):
    id: str
    user_agent: str
    ip_address: str
    remember_me: bool
    is_current: bool
    created_at: datetime
    last_used_at: datetime
    expires_at: datetime
