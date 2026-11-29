-- 004_payment_methods.sql
-- Store configurable storefront payment methods in PostgreSQL with Supabase RLS enabled.

CREATE TABLE IF NOT EXISTS public.payment_methods (
    id VARCHAR(40) PRIMARY KEY,
    label VARCHAR(120) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    provider VARCHAR(40) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_payment_methods_enabled_sort
    ON public.payment_methods (enabled, sort_order);

INSERT INTO public.payment_methods (id, label, description, provider, enabled, sort_order)
VALUES
    (
        'aba_payway',
        'ABA PayWay',
        'Pay securely with Visa, Mastercard, or ABA Mobile via PayWay.',
        'aba_payway',
        TRUE,
        1
    ),
    (
        'khqr',
        'KHQR (ABA Pay / Bakong)',
        'Scan dynamic KHQR code with ABA Mobile or any KHQR banking app.',
        'aba_payway',
        TRUE,
        2
    ),
    (
        'cod',
        'Cash on Delivery',
        'Pay in cash upon courier arrival.',
        'cod',
        TRUE,
        3
    )
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON TABLE public.payment_methods TO anon, authenticated;
DROP POLICY IF EXISTS payment_methods_public_read ON public.payment_methods;
CREATE POLICY payment_methods_public_read
    ON public.payment_methods
    FOR SELECT
    TO anon, authenticated
    USING (enabled = TRUE);
