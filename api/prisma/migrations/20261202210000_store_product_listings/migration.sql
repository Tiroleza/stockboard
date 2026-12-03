CREATE TYPE "ListingStatus" AS ENUM ('ACTIVE', 'PAUSED', 'DRAFT');
CREATE UNIQUE INDEX "products_id_tenant_id_key" ON "products"("id", "tenant_id");
CREATE TABLE "marketplace_stores" (
  "id" TEXT PRIMARY KEY,
  "tenant_id" TEXT NOT NULL REFERENCES "tenants"("id") ON DELETE RESTRICT,
  "marketplace" "MarketplaceType" NOT NULL,
  "name" TEXT NOT NULL,
  "external_account_id" TEXT NOT NULL,
  "connection_id" TEXT UNIQUE REFERENCES "marketplace_connections"("id") ON DELETE SET NULL,
  "is_demo" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("id", "tenant_id"),
  UNIQUE ("tenant_id", "marketplace", "external_account_id")
);
INSERT INTO "marketplace_stores" (id, tenant_id, marketplace, name, external_account_id, connection_id, is_demo)
SELECT 'store-' || id, tenant_id, marketplace, COALESCE(account_name, 'Minha loja'), COALESCE(external_account_id, id), id, is_demo
FROM "marketplace_connections" WHERE deleted_at IS NULL;

CREATE TABLE "product_listings" (
  "id" TEXT PRIMARY KEY,
  "tenant_id" TEXT NOT NULL REFERENCES "tenants"("id") ON DELETE RESTRICT,
  "product_id" TEXT NOT NULL,
  "store_id" TEXT NOT NULL,
  "external_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "price_cents" INTEGER NOT NULL CHECK (price_cents >= 0),
  "stock" INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  "status" "ListingStatus" NOT NULL DEFAULT 'DRAFT',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "product_listings_product_fkey" FOREIGN KEY (product_id, tenant_id) REFERENCES products(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT "product_listings_store_fkey" FOREIGN KEY (store_id, tenant_id) REFERENCES marketplace_stores(id, tenant_id) ON DELETE RESTRICT,
  UNIQUE (store_id, external_id)
);
CREATE INDEX "product_listings_tenant_product_idx" ON product_listings(tenant_id, product_id);
ALTER TABLE marketplace_stores ENABLE ROW LEVEL SECURITY;
CREATE POLICY store_tenant_isolation ON marketplace_stores FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());
ALTER TABLE product_listings ENABLE ROW LEVEL SECURITY;
CREATE POLICY listing_tenant_isolation ON product_listings FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());
