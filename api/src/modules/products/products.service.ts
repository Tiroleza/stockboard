import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Product, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { productSchema } from './product.schema';
import { z } from 'zod';

const listingSchema = z.object({
  storeId: z.string().min(1).max(128), externalId: z.string().trim().min(1).max(100),
  title: z.string().trim().min(2).max(200), priceCents: z.number().int().min(0).max(100_000_000),
  stock: z.number().int().min(0).max(1_000_000), status: z.enum(['ACTIVE', 'PAUSED', 'DRAFT']),
}).strict();
const storeSelect = { id: true, name: true, marketplace: true, isDemo: true } as const;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  private present(product: Product) {
    const totalCostCents = product.purchaseCostCents + product.packagingCostCents + product.otherCostCents;
    return { ...product, totalCostCents,
      referenceBalanceCents: product.salePriceCents === null ? null : product.salePriceCents - totalCostCents };
  }

  private parse(body: unknown) {
    const result = productSchema.safeParse(body);
    if (!result.success) throw new BadRequestException('Revise nome, SKU e custos. Informe valores positivos ou zero, com no máximo duas casas decimais.');
    return result.data;
  }

  private duplicate(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictException('Este SKU já está cadastrado na sua empresa, inclusive entre os produtos arquivados.');
    }
    throw error;
  }

  async list(tenantId: string, search: string, status: string, page: number, marketplace?: string, storeId?: string) {
    if (!['active', 'archived', 'all'].includes(status) || !Number.isSafeInteger(page) || page < 1 || page > 100000 || search.length > 160) {
      throw new BadRequestException('Filtros de produtos inválidos');
    }
    if (marketplace && !['MERCADO_LIVRE', 'SHOPEE'].includes(marketplace)) throw new BadRequestException('Canal inválido');
    const storeFilter: Prisma.MarketplaceStoreWhereInput = { tenantId, ...(storeId ? { id: storeId } : {}), ...(marketplace ? { marketplace: marketplace as 'MERCADO_LIVRE' | 'SHOPEE' } : {}) };
    const baseWhere: Prisma.ProductWhereInput = { tenantId,
      ...((storeId || marketplace) ? { listings: { some: { tenantId, store: storeFilter } } } : {}),
      ...(search ? { OR: [{ name: { contains: search, mode: 'insensitive' } }, { sku: { contains: search, mode: 'insensitive' } }] } : {}),
    };
    const where: Prisma.ProductWhereInput = { ...baseWhere,
      ...(status === 'active' ? { archivedAt: null } : status === 'archived' ? { archivedAt: { not: null } } : {}),
    };
    const [products, total, activeCount, archivedCount, missingPriceCount] = await this.prisma.$transaction([
      this.prisma.product.findMany({ where, include: { listings: { where: { tenantId, store: storeFilter }, include: { store: { select: storeSelect } }, orderBy: { createdAt: 'asc' } } }, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], take: 20, skip: (page - 1) * 20 }),
      this.prisma.product.count({ where }),
      this.prisma.product.count({ where: { ...baseWhere, archivedAt: null } }),
      this.prisma.product.count({ where: { ...baseWhere, archivedAt: { not: null } } }),
      this.prisma.product.count({ where: { ...baseWhere, archivedAt: null, salePriceCents: null } }),
    ]);
    return { data: products.map(product => this.present(product)), meta: { total, page, pageSize: 20, activeCount, archivedCount, missingPriceCount } };
  }

  async stores(tenantId: string) {
    return { data: await this.prisma.marketplaceStore.findMany({ where: { tenantId }, select: storeSelect, orderBy: [{ marketplace: 'asc' }, { name: 'asc' }] }) };
  }

  async detail(tenantId: string, id: string) {
    const product = await this.prisma.product.findFirst({ where: { tenantId, id }, include: { listings: { where: { tenantId }, include: { store: { select: storeSelect } }, orderBy: { createdAt: 'asc' } } } });
    if (!product) throw new NotFoundException('Produto não encontrado');
    return { data: this.present(product) };
  }

  async saveListing(tenantId: string, productId: string, body: unknown, id?: string) {
    const parsed = listingSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Revise loja, identificação, preço, estoque e status do anúncio');
    const input = parsed.data;
    try {
      return await this.prisma.$transaction(async tx => {
        const product = await tx.product.findFirst({ where: { id: productId, tenantId } });
        const store = await tx.marketplaceStore.findFirst({ where: { id: input.storeId, tenantId }, select: { ...storeSelect, tenant: { select: { isDemo: true } } } });
        if (!product || !store) throw new NotFoundException('Produto ou loja não encontrado');
        if (id && !await tx.productListing.findFirst({ where: { id, tenantId, productId, storeId: input.storeId } })) throw new NotFoundException('Anúncio não encontrado');
        if (!store.isDemo || !store.tenant.isDemo) throw new ForbiddenException('A edição de anúncios está disponível apenas nas lojas simuladas. A publicação oficial ainda não foi habilitada.');
        if (product.archivedAt) throw new ConflictException('Reative o produto antes de editar seus anúncios');
        const data = { ...input, tenantId, productId };
        const listing = id ? await tx.productListing.update({ where: { id }, data }) : await tx.productListing.create({ data });
        return { data: { ...listing, store: { id: store.id, name: store.name, marketplace: store.marketplace, isDemo: store.isDemo } } };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('Este identificador de anúncio já está vinculado a um produto nesta loja');
      throw error;
    }
  }

  async create(tenantId: string, body: unknown) {
    const data = this.parse(body);
    try { return { data: this.present(await this.prisma.product.create({ data: { ...data, tenantId } })) }; }
    catch (error) { return this.duplicate(error); }
  }

  async update(tenantId: string, id: string, body: unknown) {
    const data = this.parse(body);
    try {
      return await this.prisma.$transaction(async tx => {
        const result = await tx.product.updateMany({ where: { id, tenantId }, data });
        if (!result.count) throw new NotFoundException('Produto não encontrado');
        return { data: this.present((await tx.product.findFirstOrThrow({ where: { id, tenantId } }))) };
      });
    } catch (error) { return this.duplicate(error); }
  }

  async archive(tenantId: string, id: string, body: unknown) {
    if (!body || typeof body !== 'object' || !('archived' in body) || typeof body.archived !== 'boolean') throw new BadRequestException('Informe o estado do produto');
    const archivedAt = body.archived ? new Date() : null;
    const result = await this.prisma.product.updateMany({ where: { id, tenantId }, data: { archivedAt } });
    if (!result.count) throw new NotFoundException('Produto não encontrado');
    return { data: { id, archivedAt } };
  }
}
