-- 001_initial_kova_schema.sql
-- Additive PostgreSQL schema for KOVA storefront catalog, customers, orders, payments, and notifications.

CREATE TABLE IF NOT EXISTS public.products (
    id VARCHAR(80) PRIMARY KEY,
    sku VARCHAR(64) NOT NULL UNIQUE,
    slug VARCHAR(120) NOT NULL UNIQUE,
    name VARCHAR(180) NOT NULL,
    category VARCHAR(40) NOT NULL,
    subcategory VARCHAR(80) NOT NULL DEFAULT 'Essentials',
    color_name VARCHAR(60) NOT NULL DEFAULT 'Default',
    unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
    stock INTEGER NOT NULL DEFAULT 50 CHECK (stock >= 0),
    image_src VARCHAR(300) NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_products_category ON public.products (category);

CREATE TABLE IF NOT EXISTS public.customers (
    id VARCHAR(80) PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(180) NOT NULL UNIQUE,
    phone VARCHAR(40) NOT NULL DEFAULT '',
    address VARCHAR(255) NOT NULL DEFAULT '',
    city VARCHAR(100) NOT NULL DEFAULT '',
    province VARCHAR(100) NOT NULL DEFAULT '',
    postal_code VARCHAR(32) NOT NULL DEFAULT '',
    country VARCHAR(80) NOT NULL DEFAULT 'Cambodia',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.orders (
    id VARCHAR(80) PRIMARY KEY,
    order_number VARCHAR(40) NOT NULL UNIQUE,
    customer_id VARCHAR(80) NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
    customer_name VARCHAR(120) NOT NULL,
    customer_email VARCHAR(180) NOT NULL,
    customer_phone VARCHAR(40) NOT NULL,
    shipping_address VARCHAR(255) NOT NULL,
    shipping_city VARCHAR(100) NOT NULL,
    shipping_province VARCHAR(100) NOT NULL,
    shipping_postal_code VARCHAR(32) NOT NULL,
    shipping_country VARCHAR(80) NOT NULL DEFAULT 'Cambodia',
    subtotal NUMERIC(10, 2) NOT NULL CHECK (subtotal >= 0),
    shipping_fee NUMERIC(10, 2) NOT NULL CHECK (shipping_fee >= 0),
    discount NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (discount >= 0),
    total_amount NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
    currency VARCHAR(8) NOT NULL DEFAULT 'USD',
    payment_status VARCHAR(32) NOT NULL DEFAULT 'Pending',
    order_status VARCHAR(32) NOT NULL DEFAULT 'Pending Payment',
    inventory_deducted BOOLEAN NOT NULL DEFAULT FALSE,
    promo_code VARCHAR(40) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_orders_customer_email ON public.orders (customer_email);
CREATE INDEX IF NOT EXISTS ix_orders_payment_status ON public.orders (payment_status);
CREATE INDEX IF NOT EXISTS ix_orders_order_status ON public.orders (order_status);
CREATE INDEX IF NOT EXISTS ix_orders_payment_status_order_status ON public.orders (payment_status, order_status);
CREATE INDEX IF NOT EXISTS ix_orders_created_at ON public.orders (created_at);

CREATE TABLE IF NOT EXISTS public.order_items (
    id VARCHAR(80) PRIMARY KEY,
    order_id VARCHAR(80) NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    product_id VARCHAR(80) NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
    product_name VARCHAR(180) NOT NULL,
    color_name VARCHAR(60) NOT NULL,
    size VARCHAR(24) NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
    line_total NUMERIC(10, 2) NOT NULL CHECK (line_total >= 0),
    image_src VARCHAR(300) NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.payments (
    id VARCHAR(80) PRIMARY KEY,
    order_id VARCHAR(80) NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    payment_reference VARCHAR(64) NOT NULL UNIQUE,
    transaction_id VARCHAR(80) NOT NULL UNIQUE,
    payment_provider VARCHAR(40) NOT NULL DEFAULT 'aba_payway',
    payment_method VARCHAR(40) NOT NULL DEFAULT 'aba_payway',
    amount NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
    refunded_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (refunded_amount >= 0),
    currency VARCHAR(8) NOT NULL DEFAULT 'USD',
    payment_status VARCHAR(32) NOT NULL DEFAULT 'Pending',
    checkout_url VARCHAR(500) NULL,
    qr_payload TEXT NULL,
    failure_reason VARCHAR(255) NULL,
    expires_at TIMESTAMPTZ NULL,
    paid_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_payments_payment_status ON public.payments (payment_status);
CREATE INDEX IF NOT EXISTS ix_payments_provider_status ON public.payments (payment_provider, payment_status);
CREATE INDEX IF NOT EXISTS ix_payments_created_at ON public.payments (created_at);

CREATE TABLE IF NOT EXISTS public.payment_events (
    id VARCHAR(80) PRIMARY KEY,
    payment_id VARCHAR(80) NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
    event_type VARCHAR(64) NOT NULL,
    provider_event_id VARCHAR(120) NOT NULL,
    event_payload TEXT NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_payment_provider_event UNIQUE (payment_id, provider_event_id)
);

CREATE INDEX IF NOT EXISTS ix_payment_events_provider_event_id ON public.payment_events (provider_event_id);

CREATE TABLE IF NOT EXISTS public.admin_notifications (
    id VARCHAR(80) PRIMARY KEY,
    title VARCHAR(180) NOT NULL,
    message VARCHAR(400) NOT NULL,
    target_section VARCHAR(40) NOT NULL DEFAULT 'payments',
    tone VARCHAR(24) NOT NULL DEFAULT 'success',
    read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_admin_notifications_created_at ON public.admin_notifications (created_at);
