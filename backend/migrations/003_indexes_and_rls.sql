-- 003_indexes_and_rls.sql
-- Ensure every foreign key column has a covering index and enable Supabase Row Level Security on all public tables.

CREATE INDEX IF NOT EXISTS ix_orders_customer_id ON public.orders (customer_id);
CREATE INDEX IF NOT EXISTS ix_order_items_order_id ON public.order_items (order_id);
CREATE INDEX IF NOT EXISTS ix_order_items_product_id ON public.order_items (product_id);
CREATE INDEX IF NOT EXISTS ix_payments_order_id ON public.payments (order_id);
CREATE INDEX IF NOT EXISTS ix_payment_events_payment_id ON public.payment_events (payment_id);
CREATE INDEX IF NOT EXISTS ix_role_permissions_role_id ON public.role_permissions (role_id);
CREATE INDEX IF NOT EXISTS ix_role_permissions_permission_id ON public.role_permissions (permission_id);
CREATE INDEX IF NOT EXISTS ix_users_role_id ON public.users (role_id);
CREATE INDEX IF NOT EXISTS ix_admin_invitations_role_id ON public.admin_invitations (role_id);
CREATE INDEX IF NOT EXISTS ix_admin_invitations_created_by ON public.admin_invitations (created_by);
CREATE INDEX IF NOT EXISTS ix_password_reset_tokens_user_id ON public.password_reset_tokens (user_id);
CREATE INDEX IF NOT EXISTS ix_auth_sessions_user_id ON public.auth_sessions (user_id);

-- Enable Row Level Security across all exposed public schema tables (Supabase Security Best Practice)
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.password_reset_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schema_migrations ENABLE ROW LEVEL SECURITY;

-- Restrict direct Data API access for sensitive operational, auth, and payment tables.
-- Storefront & Admin API requests authenticate and authorize through FastAPI + JWT/RBAC.
REVOKE ALL ON TABLE
    public.customers,
    public.orders,
    public.order_items,
    public.payments,
    public.payment_events,
    public.admin_notifications,
    public.roles,
    public.permissions,
    public.role_permissions,
    public.users,
    public.admin_invitations,
    public.password_reset_tokens,
    public.auth_sessions,
    public.schema_migrations
FROM anon, authenticated;

-- Allow read-only public storefront access to active products if queried via Supabase Data API
GRANT SELECT ON TABLE public.products TO anon, authenticated;
DROP POLICY IF EXISTS products_public_read ON public.products;
CREATE POLICY products_public_read
    ON public.products
    FOR SELECT
    TO anon, authenticated
    USING (is_active = TRUE);
