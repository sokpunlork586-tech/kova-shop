# KOVA Minimalist Store — FastAPI Payment & Order Backend

## Features
- Server-side checkout pricing & inventory validation
- PostgreSQL / SQLAlchemy models (`orders`, `order_items`, `payments`, `payment_events`, `products`, `customers`)
- ABA PayWay payment gateway layer (`purchase`, `check-transaction-2`, `X-PayWay-HMAC-SHA512` webhook verification)
- Sandbox simulation mode when merchant credentials are not configured
- Admin payment management, order status synchronization, refund tracking, and payment reporting

## Setup
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## ABA PayWay Configuration
Set these environment variables in `backend/.env` when connecting to ABA PayWay Sandbox or Production:
- `ABA_PAYWAY_MERCHANT_ID` — Merchant ID issued by ABA Bank
- `ABA_PAYWAY_API_KEY` — Secret API key used for HMAC-SHA512 request & webhook signatures
- `ABA_PAYWAY_BASE_URL` — `https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1` (sandbox) or `https://checkout.payway.com.kh/api/payment-gateway/v1` (production)
- `ABA_PAYWAY_SANDBOX_SIMULATION` — `false` when using live ABA PayWay endpoints; `true` for local sandbox testing without merchant keys

## Testing
```bash
cd backend
pytest -v
```
