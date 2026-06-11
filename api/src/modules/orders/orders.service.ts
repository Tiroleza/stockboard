import { Injectable } from '@nestjs/common';
import { MarketplaceType, OrderStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface FindAllParams {
  cursor?: string;
  limit?: number;
  marketplace?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  minAmountCents?: number;
  maxAmountCents?: number;
  attentionPreset?: string;
}

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(tenantId: string, params: FindAllParams) {
    const { cursor, limit = 20 } = params;
    const take = Math.min(limit, 100);
    const where = this.buildWhere(tenantId, params);

    const items = await this.prisma.order.findMany({
      where,
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      include: {
        items: true,
        fees: { where: { deletedAt: null } },
      },
    });

    const hasNextPage = items.length > take;
    const pageItems = hasNextPage ? items.slice(0, take) : items;
    const data = pageItems.map((order) => {
      const marketplaceFeeCents = order.fees
        .filter((fee) => fee.type === 'COMMISSION')
        .reduce((sum, fee) => sum + fee.amountCents, 0);
      const feeShippingCents = order.fees
        .filter((fee) => fee.type === 'SHIPPING')
        .reduce((sum, fee) => sum + fee.amountCents, 0);
      const otherFeesCents = order.fees
        .filter((fee) => fee.type === 'OTHER')
        .reduce((sum, fee) => sum + fee.amountCents, 0);
      const totalFeesCents = marketplaceFeeCents + feeShippingCents + otherFeesCents;
      const netMarginCents = order.totalAmountCents - order.shippingCostCents - totalFeesCents;
      const netMarginPercent =
        order.totalAmountCents > 0
          ? Math.round((netMarginCents / order.totalAmountCents) * 10000)
          : null;

      return {
        id: order.id,
        tenantId: order.tenantId,
        marketplace: order.marketplace,
        externalId: order.externalId,
        status: order.status,
        totalAmountCents: order.totalAmountCents,
        shippingCostCents: order.shippingCostCents,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        deletedAt: order.deletedAt,
        items: order.items.map((item) => ({
          id: item.id,
          title: item.title,
          quantity: item.quantity,
          unitPriceCents: item.unitPriceCents,
        })),
        netMarginCents,
        netMarginPercent,
        reconciliationStatus: null,
        financialBreakdown: {
          grossRevenueCents: order.totalAmountCents,
          marketplaceFeeCents,
          shippingCents: order.shippingCostCents + feeShippingCents,
          otherFeesCents,
          productCostCents: null,
        },
      };
    });
    const nextCursor = hasNextPage ? data[data.length - 1].id : null;

    return { data, nextCursor };
  }

  async countByTenant(
    tenantId: string,
    filters: Omit<FindAllParams, 'cursor' | 'limit'>,
  ): Promise<number> {
    return this.prisma.order.count({ where: this.buildWhere(tenantId, filters) });
  }

  private buildWhere(
    tenantId: string,
    filters: Omit<FindAllParams, 'cursor' | 'limit'>,
  ): Prisma.OrderWhereInput {
    const createdAt: Prisma.DateTimeFilter = {};
    if (filters.dateFrom) createdAt.gte = new Date(`${filters.dateFrom}T00:00:00.000Z`);
    if (filters.dateTo) createdAt.lte = new Date(`${filters.dateTo}T23:59:59.999Z`);

    const totalAmountCents: Prisma.IntFilter = {};
    if (filters.minAmountCents !== undefined && Number.isFinite(filters.minAmountCents)) {
      totalAmountCents.gte = filters.minAmountCents;
    }
    if (filters.maxAmountCents !== undefined && Number.isFinite(filters.maxAmountCents)) {
      totalAmountCents.lte = filters.maxAmountCents;
    }

    const marketplace = this.parseMarketplace(filters.marketplace);
    const status = this.parseStatus(filters.status);

    const where: Prisma.OrderWhereInput = {
      tenantId,
      deletedAt: null,
      ...(marketplace ? { marketplace } : {}),
      ...(status ? { status } : {}),
      ...(Object.keys(createdAt).length ? { createdAt } : {}),
      ...(Object.keys(totalAmountCents).length ? { totalAmountCents } : {}),
      ...(filters.search
        ? { externalId: { contains: filters.search, mode: 'insensitive' } }
        : {}),
    };

    if (filters.attentionPreset === 'stalePending') {
      where.status = 'PENDING';
      where.createdAt = {
        ...(typeof where.createdAt === 'object' && where.createdAt !== null
          ? where.createdAt
          : {}),
        lte: new Date(Date.now() - 48 * 60 * 60 * 1000),
      };
    }

    if (filters.attentionPreset === 'cancelledLast7d') {
      where.status = 'CANCELLED';
      where.createdAt = {
        ...(typeof where.createdAt === 'object' && where.createdAt !== null
          ? where.createdAt
          : {}),
        gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      };
    }

    if (filters.attentionPreset === 'returnedThisMonth') {
      const now = new Date();
      where.status = 'RETURNED';
      where.createdAt = {
        ...(typeof where.createdAt === 'object' && where.createdAt !== null
          ? where.createdAt
          : {}),
        gte: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
      };
    }

    return where;
  }

  private parseMarketplace(value?: string): MarketplaceType | undefined {
    return Object.values(MarketplaceType).includes(value as MarketplaceType)
      ? (value as MarketplaceType)
      : undefined;
  }

  private parseStatus(value?: string): OrderStatus | undefined {
    return Object.values(OrderStatus).includes(value as OrderStatus)
      ? (value as OrderStatus)
      : undefined;
  }
}
