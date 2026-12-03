import { config } from 'dotenv';
config({ path: '.env.local', quiet: true });
config({ quiet: true });
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { hash } from 'bcrypt';
import { demoOrder } from '../src/modules/demo/demo-data';
import { seedDemoProducts } from '../src/modules/demo/demo-products';

const connectionString = process.env.DATABASE_POOL_URL ?? process.env.DATABASE_URL;
if (!connectionString || !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(connectionString).hostname) || process.env.NODE_ENV === 'production') {
  throw new Error('A preparação demonstrativa requer banco local e ambiente de desenvolvimento.');
}
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
const tenantId = 'stockboard-presentation-demo';
const email = 'stockboard@visitante.com';

async function main() {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && existing.tenantId !== tenantId) throw new Error('Email demonstrativo já pertence a outra empresa; nenhum dado foi alterado.');
  const passwordHash = await hash('stock777@', 12);
  await prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.findUnique({ where: { id: tenantId } });
    if (tenant && !tenant.isDemo) throw new Error('A empresa de destino não é demonstrativa');
    await tx.tenant.upsert({ where: { id: tenantId }, create: { id: tenantId, name: 'TechStore • Demonstração', isDemo: true }, update: {} });
    await tx.user.upsert({ where: { email }, create: { email, name: 'Apresentação StockBoard', tenantId, role: 'OWNER', passwordHash }, update: {} });
    // Only replace this dedicated tenant. Other accounts and companies are untouched.
    await tx.fee.deleteMany({ where: { tenantId } });
    await tx.payment.deleteMany({ where: { tenantId } });
    await tx.orderItem.deleteMany({ where: { order: { tenantId } } });
    await tx.order.deleteMany({ where: { tenantId } });
    const now = new Date();
    for (let day = 89; day >= 0; day--) {
      for (let slot = 0; slot < 4; slot++) {
        const createdAt = new Date(now.getTime() - (day * 24 + slot) * 3600000);
        const sequence = day * 4 + slot;
        await tx.order.create({ data: demoOrder(tenantId, sequence, createdAt, slot % 2 ? 'SHOPEE' : 'MERCADO_LIVRE') });
      }
    }
    for (const marketplace of ['MERCADO_LIVRE', 'SHOPEE'] as const) {
      await tx.marketplaceConnection.upsert({
        where: { tenantId_marketplace: { tenantId, marketplace } },
        create: { tenantId, marketplace, isDemo: true, accessToken: 'DEMO-NO-EXTERNAL-ACCESS', accountName: 'TechStore demonstrativa', syncStatus: 'SUCCEEDED', lastSyncAt: now, recordsSynced: 180 },
        update: { isDemo: true, syncStatus: 'SUCCEEDED', lastSyncAt: now, recordsSynced: 180, deletedAt: null, requiresReconnect: false, lastSyncError: null },
      });
    }
    await seedDemoProducts(tx, tenantId);
  }, { timeout: 60000 });
  console.log('Demonstração pronta: 360 pedidos, 90 dias, Mercado Livre e Shopee.');
  console.log('Login local: stockboard@visitante.com | senha inicial: stock777@ (contas existentes preservam a senha).');
}
main().catch(() => { console.error('Falha ao preparar demonstração. Verifique banco local e conflitos de conta; nenhuma substituição parcial foi gravada.'); process.exitCode = 1; }).finally(() => prisma.$disconnect());
