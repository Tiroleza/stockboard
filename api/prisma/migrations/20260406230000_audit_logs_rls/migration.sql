-- Enable RLS for audit logs after the audit_logs table has been created.
-- Tenant users can read their own tenant's logs; API writes use the service role.

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY audit_log_tenant_isolation ON audit_logs
  FOR SELECT
  USING (tenant_id = public.current_tenant_id());
