import { config } from 'dotenv';
config({ path: '.env.local', quiet: true }); config({ quiet: true });
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { seedDemoProducts } from '../src/modules/demo/demo-products';

const connectionString = process.env.DATABASE_POOL_URL ?? process.env.DATABASE_URL;
if (!connectionString || !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(connectionString).hostname) || process.env.NODE_ENV === 'production') throw new Error('Este comando requer banco local de desenvolvimento.');
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
async function main() {
  const tenant = await prisma.tenant.findFirst({ where: { id: 'stockboard-presentation-demo', isDemo: true, deletedAt: null } });
  if (!tenant) throw new Error('Prepare a empresa demonstrativa primeiro.');
  await prisma.$transaction(tx => seedDemoProducts(tx, tenant.id));
  console.log('Catálogo demonstrativo preparado: seis produtos de exemplo. Produtos existentes e pedidos foram preservados.');
}
main().catch(() => { console.error('Não foi possível preparar o catálogo demonstrativo. Confira a migração e o banco local.'); process.exitCode = 1; }).finally(() => prisma.$disconnect());
