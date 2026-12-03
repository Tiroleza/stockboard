ALTER TABLE "tenants" ADD COLUMN "is_demo" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "orders" ADD COLUMN "product_cost_cents" INTEGER;
ALTER TABLE "marketplace_connections"
 ADD COLUMN "account_name" TEXT,
 ADD COLUMN "sync_status" TEXT NOT NULL DEFAULT 'IDLE',
 ADD COLUMN "last_attempt_at" TIMESTAMP(3),
 ADD COLUMN "last_sync_error" TEXT,
 ADD COLUMN "records_synced" INTEGER NOT NULL DEFAULT 0,
 ADD COLUMN "requires_reconnect" BOOLEAN NOT NULL DEFAULT false,
 ADD COLUMN "is_demo" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "marketplace_connections_tenant_id_marketplace_key" ON "marketplace_connections"("tenant_id", "marketplace");
