CREATE TABLE "products" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "sku" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "sale_price_cents" INTEGER,
  "purchase_cost_cents" INTEGER NOT NULL,
  "packaging_cost_cents" INTEGER NOT NULL DEFAULT 0,
  "other_cost_cents" INTEGER NOT NULL DEFAULT 0,
  "notes" TEXT,
  "archived_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "products_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "products_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "products_nonnegative_costs" CHECK ("purchase_cost_cents" >= 0 AND "packaging_cost_cents" >= 0 AND "other_cost_cents" >= 0 AND ("sale_price_cents" IS NULL OR "sale_price_cents" >= 0))
);
CREATE UNIQUE INDEX "products_tenant_id_sku_key" ON "products"("tenant_id", "sku");
CREATE INDEX "products_tenant_id_archived_at_idx" ON "products"("tenant_id", "archived_at");

ALTER TABLE "products" ENABLE ROW LEVEL SECURITY;
CREATE POLICY product_tenant_isolation ON "products"
  FOR ALL
  USING (tenant_id = public.current_tenant_id())
  WITH CHECK (tenant_id = public.current_tenant_id());
