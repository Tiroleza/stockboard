BEGIN;

CREATE TABLE public.assistant_data_revisions (
  tenant_id TEXT PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE ON UPDATE CASCADE,
  revision BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE public.assistant_data_revisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY assistant_revision_tenant_read ON public.assistant_data_revisions
  FOR SELECT USING (tenant_id = public.current_tenant_id());

-- Run once per statement and touch each affected tenant once, including bulk
-- imports and deletes. A rollback also rolls back the revision.
CREATE FUNCTION public.bump_assistant_data_revision()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  affected_tenants TEXT[];
  changed_at TIMESTAMP(3) := clock_timestamp() AT TIME ZONE 'UTC';
BEGIN
  IF TG_OP = 'UPDATE' THEN
    SELECT ARRAY(SELECT tenant_id FROM changed_rows UNION SELECT tenant_id FROM previous_rows)
      INTO affected_tenants;
  ELSE
    SELECT ARRAY(SELECT DISTINCT tenant_id FROM changed_rows) INTO affected_tenants;
  END IF;

  INSERT INTO public.assistant_data_revisions (tenant_id, created_at, updated_at)
  SELECT tenant_id, changed_at, changed_at
  FROM unnest(affected_tenants) AS tenants(tenant_id)
  ORDER BY tenant_id
  ON CONFLICT (tenant_id) DO UPDATE SET
    revision = assistant_data_revisions.revision + 1,
    updated_at = GREATEST(assistant_data_revisions.updated_at, EXCLUDED.updated_at);
  RETURN NULL;
END;
$$;

DO $$
DECLARE
  source_table TEXT;
BEGIN
  FOREACH source_table IN ARRAY ARRAY['orders', 'payments', 'fees'] LOOP
    EXECUTE format('CREATE TRIGGER assistant_revision_insert AFTER INSERT ON public.%I
      REFERENCING NEW TABLE AS changed_rows FOR EACH STATEMENT
      EXECUTE FUNCTION public.bump_assistant_data_revision()', source_table);
    EXECUTE format('CREATE TRIGGER assistant_revision_update AFTER UPDATE ON public.%I
      REFERENCING OLD TABLE AS previous_rows NEW TABLE AS changed_rows FOR EACH STATEMENT
      EXECUTE FUNCTION public.bump_assistant_data_revision()', source_table);
    EXECUTE format('CREATE TRIGGER assistant_revision_delete AFTER DELETE ON public.%I
      REFERENCING OLD TABLE AS changed_rows FOR EACH STATEMENT
      EXECUTE FUNCTION public.bump_assistant_data_revision()', source_table);
  END LOOP;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.bump_assistant_data_revision() FROM PUBLIC;

COMMIT;
