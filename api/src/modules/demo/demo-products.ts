import { Prisma } from '@prisma/client';

/** Upserts only missing examples; reruns preserve the customer's catalog edits. */
export async function seedDemoProducts(tx: Prisma.TransactionClient, tenantId: string) {
  const products = [
    ['DEMO-FONE-BT', 'Fone Bluetooth JBL Tune', 19990, 10500, 350, 150],
    ['DEMO-CARREGADOR', 'Carregador USB-C 65W', 12990, 6400, 250, 100],
    ['DEMO-MOUSE', 'Mouse sem fio Logitech', 15990, 8200, 300, 120],
    ['DEMO-TECLADO', 'Teclado mecânico ABNT2', 24990, 13500, 550, 200],
    ['DEMO-SUPORTE', 'Suporte para notebook', null, 3800, 250, 0],
    ['DEMO-HUB', 'Hub USB-C 7 em 1', 18990, 9200, 300, 150],
  ] as const;
  const connections = await tx.marketplaceConnection.findMany({ where: { tenantId, isDemo: true, deletedAt: null } });
  const stores = [];
  for (const connection of connections) {
    const store = await tx.marketplaceStore.upsert({ where: { connectionId: connection.id }, update: {}, create: {
      tenantId, marketplace: connection.marketplace, connectionId: connection.id, externalAccountId: connection.externalAccountId ?? connection.id,
      name: connection.marketplace === 'SHOPEE' ? 'TechStore Shopee' : 'TechStore Mercado Livre', isDemo: true,
    } });
    stores.push(store);
  }
  for (const [index, [sku, name, salePriceCents, purchaseCostCents, packagingCostCents, otherCostCents]] of products.entries()) {
    const product = await tx.product.upsert({ where: { tenantId_sku: { tenantId, sku } }, update: {},
      create: { tenantId, sku, name, salePriceCents, purchaseCostCents, packagingCostCents, otherCostCents, notes: 'Produto de exemplo da loja demonstrativa. Os custos podem ser editados.' },
    });
    for (const store of stores) {
      // Deliberately show products on both channels and products exclusive to one.
      if (index === 4 && store.marketplace === 'SHOPEE' || index === 5 && store.marketplace === 'MERCADO_LIVRE') continue;
      const externalId = `SIM-${store.marketplace === 'SHOPEE' ? 'SH' : 'ML'}-${index + 1}`;
      await tx.productListing.upsert({ where: { storeId_externalId: { storeId: store.id, externalId } }, update: {}, create: {
        tenantId, storeId: store.id, productId: product.id, externalId, title: name,
        priceCents: (salePriceCents ?? 8990) + (store.marketplace === 'SHOPEE' ? 1000 : 0), stock: index === 3 ? 0 : 12 + index * 7,
        status: index === 3 ? 'PAUSED' : 'ACTIVE',
      } });
    }
  }
}
