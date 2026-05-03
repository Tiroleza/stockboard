-- ADR-004: Enable Row Level Security on all tenant-scoped tables.
-- Supabase uses `auth.uid()` to identify the current user. RLS policies
-- join through the `users` table to resolve tenant_id from the JWT sub claim.
--
-- The service role (used by the API server) bypasses RLS automatically in
-- Supabase. These policies protect against direct client access and ensure
-- tenant isolation at the database level.

-- Prisma validates migrations against a shadow database. That database does
-- not include Supabase's `auth` schema, so provide a no-op fallback only when
-- `auth.uid()` is absent. Real Supabase databases are left untouched.
CREATE SCHEMA IF NOT EXISTS auth;

DO $$
BEGIN
  IF to_regprocedure('auth.uid()') IS NULL THEN
    CREATE FUNCTION auth.uid()
    RETURNS uuid
    LANGUAGE sql
    STABLE
    AS 'SELECT NULL::uuid';
  END IF;
END $$;

-- ── Helper function: resolve tenant_id from the current JWT ─────────────────

CREATE OR REPLACE FUNCTION public.current_tenant_id()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT tenant_id FROM users WHERE id = auth.uid()::text LIMIT 1;
$$;

-- ── Enable RLS on all tenant-scoped tables ──────────────────────────────────

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE fees ENABLE ROW LEVEL SECURITY;

-- ── Tenants ─────────────────────────────────────────────────────────────────

CREATE POLICY tenant_isolation ON tenants
  FOR ALL
  USING (id = public.current_tenant_id())
  WITH CHECK (id = public.current_tenant_id());

-- ── Users ───────────────────────────────────────────────────────────────────

CREATE POLICY user_tenant_isolation ON users
  FOR ALL
  USING (tenant_id = public.current_tenant_id())
  WITH CHECK (tenant_id = public.current_tenant_id());

-- ── Marketplace Connections ─────────────────────────────────────────────────

CREATE POLICY mc_tenant_isolation ON marketplace_connections
  FOR ALL
  USING (tenant_id = public.current_tenant_id())
  WITH CHECK (tenant_id = public.current_tenant_id());

-- ── Orders ──────────────────────────────────────────────────────────────────

CREATE POLICY order_tenant_isolation ON orders
  FOR ALL
  USING (tenant_id = public.current_tenant_id())
  WITH CHECK (tenant_id = public.current_tenant_id());

-- ── Order Items (join through orders) ───────────────────────────────────────

CREATE POLICY order_item_tenant_isolation ON order_items
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM orders
      WHERE orders.id = order_items.order_id
        AND orders.tenant_id = public.current_tenant_id()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM orders
      WHERE orders.id = order_items.order_id
        AND orders.tenant_id = public.current_tenant_id()
    )
  );

-- ── Payments ────────────────────────────────────────────────────────────────

CREATE POLICY payment_tenant_isolation ON payments
  FOR ALL
  USING (tenant_id = public.current_tenant_id())
  WITH CHECK (tenant_id = public.current_tenant_id());

-- ── Fees ────────────────────────────────────────────────────────────────────

CREATE POLICY fee_tenant_isolation ON fees
  FOR ALL
  USING (tenant_id = public.current_tenant_id())
  WITH CHECK (tenant_id = public.current_tenant_id());
