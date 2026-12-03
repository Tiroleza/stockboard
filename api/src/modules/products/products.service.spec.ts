import { ProductsService } from './products.service';
import { Prisma } from '@prisma/client';

const input = { name: ' Fone Bluetooth ', sku: ' fone-01 ', salePriceCents: 19990, purchaseCostCents: 10000, packagingCostCents: 350, otherCostCents: 150, notes: null };
const listing = { storeId: 'shop-a', title: 'Fone na loja A', externalId: 'SIM-001', priceCents: 19990, stock: 12, status: 'ACTIVE' };
function setup() {
  const tx = {
    product: { findFirst: jest.fn().mockResolvedValue({ id: 'product-a', tenantId: 'tenant-a', archivedAt: null }), updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    marketplaceStore: { findFirst: jest.fn().mockResolvedValue({ id: 'shop-a', name: 'Loja A', marketplace: 'SHOPEE', isDemo: true, tenant: { isDemo: true } }) },
    productListing: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({ id: 'listing-a' }), update: jest.fn() },
  };
  const prisma = { ...tx, product: { ...tx.product, create: jest.fn().mockResolvedValue({ id: 'new', ...input }) }, $transaction: jest.fn(async (fn: (value: typeof tx) => unknown) => fn(tx)) };
  return { tx, prisma, service: new ProductsService(prisma as never) };
}
describe('Product catalog, ownership and local listings', () => {
  it('normalizes SKU, calculates integer costs and preserves the tenant', async () => {
    const s = setup(); const result = await s.service.create('tenant-a', input);
    expect(s.prisma.product.create).toHaveBeenCalledWith({ data: { ...input, name: 'Fone Bluetooth', sku: 'FONE-01', tenantId: 'tenant-a' } });
    expect(result.data.totalCostCents).toBe(10500);
    expect(result.data.referenceBalanceCents).toBe(9490);
  });
  it.each([{ ...input, purchaseCostCents: -1 }, { ...input, purchaseCostCents: 1.5 }, { ...input, tenantId: 'other' }])('rejects negative/fractional money and tenant injection', async invalid => {
    const s = setup(); await expect(s.service.create('tenant-a', invalid)).rejects.toThrow(); expect(s.prisma.product.create).not.toHaveBeenCalled();
  });
  it('reports duplicate SKUs without exposing database internals', async () => {
    const s = setup(); s.prisma.product.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('private database information', { code: 'P2002', clientVersion: '7' }));
    await expect(s.service.create('tenant-a', input)).rejects.toThrow('Este SKU já está cadastrado');
  });
  it('scopes archival to the authenticated company', async () => {
    const s = setup(); await expect(s.service.archive('tenant-b', 'product-a', { archived: true })).rejects.toThrow('Produto não encontrado');
    expect(s.prisma.product.updateMany).toHaveBeenCalledWith({ where: { id: 'product-a', tenantId: 'tenant-b' }, data: { archivedAt: expect.any(Date) } });
  });
  it('rejects a listing when the product or store belongs to another tenant', async () => {
    const s = setup(); s.tx.marketplaceStore.findFirst.mockResolvedValue(null);
    await expect(s.service.saveListing('tenant-a', 'product-a', listing)).rejects.toThrow('Produto ou loja não encontrado');
    expect(s.tx.marketplaceStore.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'shop-a', tenantId: 'tenant-a' } }));
    expect(s.tx.productListing.create).not.toHaveBeenCalled();
  });
  it('does not edit real marketplace listings', async () => {
    const s = setup(); s.tx.marketplaceStore.findFirst.mockResolvedValue({ id: 'real', isDemo: false, tenant: { isDemo: true } });
    await expect(s.service.saveListing('tenant-a', 'product-a', listing)).rejects.toThrow('apenas nas lojas simuladas');
    expect(s.tx.productListing.create).not.toHaveBeenCalled();
  });
  it('does not move an existing listing to a different product or shop', async () => {
    const s = setup(); await expect(s.service.saveListing('tenant-a', 'product-a', listing, 'listing-from-another-product')).rejects.toThrow('Anúncio não encontrado');
    expect(s.tx.productListing.update).not.toHaveBeenCalled();
  });
  it('blocks listing edits while a product is archived', async () => {
    const s = setup(); s.tx.product.findFirst.mockResolvedValue({ id: 'product-a', archivedAt: new Date() });
    await expect(s.service.saveListing('tenant-a', 'product-a', listing)).rejects.toThrow('Reative o produto');
    expect(s.tx.productListing.create).not.toHaveBeenCalled();
  });
});
