import { MarketplaceType, OrderStatus, Prisma } from '@prisma/client';

const products = [
  ['Fone Bluetooth JBL Tune', 19990, 10500], ['Carregador USB-C 65W', 12990, 6400],
  ['Mouse sem fio Logitech', 15990, 8200], ['Teclado mecânico ABNT2', 24990, 13500],
  ['Suporte para notebook', 8990, 3800], ['Hub USB-C 7 em 1', 18990, 9200],
] as const;
const statuses: OrderStatus[] = ['PAID', 'SHIPPED', 'DELIVERED', 'DELIVERED', 'PAID', 'PENDING', 'CANCELLED', 'RETURNED'];

/** All amounts are fictional centavos. No external API, tokens or customer PII. */
export function demoOrder(tenantId: string, sequence: number, createdAt: Date, marketplace: MarketplaceType): Prisma.OrderCreateInput {
  const [title, price, cost] = products[sequence % products.length];
  const quantity = sequence % 3 + 1;
  const gross = price * quantity;
  const status = statuses[(sequence + Math.floor(sequence / 8)) % statuses.length];
  const commission = Math.round(gross * (marketplace === 'SHOPEE' ? 0.16 : 0.13));
  const shipping = 1590;
  const other = 250;
  const productCost = sequence % 19 === 0 ? gross : cost * quantity;
  const payable = ['PAID', 'SHIPPED', 'DELIVERED'].includes(status);
  const missing = sequence % 13 === 0;
  const mismatch = sequence % 11 === 0;
  const externalId = `DEMO-${marketplace === 'SHOPEE' ? 'SH' : 'ML'}-${String(sequence).padStart(6, '0')}`;
  return {
    tenant: { connect: { id: tenantId } }, marketplace, externalId, status,
    totalAmountCents: gross, shippingCostCents: shipping, productCostCents: productCost,
    createdAt, updatedAt: createdAt,
    items: { create: { externalId: `${externalId}-1`, title, quantity, unitPriceCents: price, feeCents: 0 } },
    fees: { create: [
      { tenantId, type: 'COMMISSION', amountCents: commission, description: 'Comissão simulada' },
      { tenantId, type: 'OTHER', amountCents: other, description: 'Tarifa simulada' },
    ] },
    payments: !missing && payable ? { create: {
      tenantId, marketplace, externalId: `PAY-${externalId}`, amountCents: gross - (mismatch ? 950 : 0),
      status: 'APPROVED', paidAt: createdAt, createdAt,
    } } : undefined,
  };
}
