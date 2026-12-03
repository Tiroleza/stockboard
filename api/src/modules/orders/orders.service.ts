import { Injectable } from '@nestjs/common';
import { MarketplaceType, OrderStatus, Prisma } from '@prisma/client';
import { orderFinancials } from '../financial/order-financials';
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
  reconciliation?: string;
}

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(tenantId: string, params: FindAllParams) {
    const { cursor, limit = 20 } = params;
    const take = Math.min(limit, 100);
    const where = this.buildWhere(tenantId, params);

    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    const advanced = Boolean(params.reconciliation || ['divergences', 'negativeMargin'].includes(params.attentionPreset ?? ''));
    const items = await this.prisma.order.findMany({
      where,
      ...(!advanced ? { take: take + 1, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) } : {}),
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      include: { items: true, fees: { where: { deletedAt: null } }, payments: { where: { deletedAt: null } } },
    });
    const mapped = items.map(order => ({ ...order, payments: undefined, fees: undefined,
      ...orderFinancials(order, tenant?.isDemo ?? false),
    }));
    const filtered = mapped.filter(order => {
      if (params.reconciliation && order.reconciliationStatus !== params.reconciliation) return false;
      if (params.attentionPreset === 'negativeMargin' && (order.netMarginCents === null || order.netMarginCents >= 0)) return false;
      if (params.attentionPreset === 'divergences' && (!order.reconciliationStatus || order.reconciliationStatus === 'MATCHED')) return false;
      return true;
    });
    const start = advanced && cursor ? Math.max(0, filtered.findIndex(o => o.id === cursor) + 1) : 0;
    const page = filtered.slice(start, start + take + 1);
    const hasNextPage = page.length > take;
    const data = page.slice(0, take);
    return { data, nextCursor: hasNextPage ? data[data.length - 1].id : null };
  }

  async countByTenant(
    tenantId: string,
    filters: Omit<FindAllParams, 'cursor' | 'limit'>,
  ): Promise<number> {
    if (filters.reconciliation || ['divergences', 'negativeMargin'].includes(filters.attentionPreset ?? '')) {
      let count = 0;
      let cursor: string | undefined;
      do {
        const page = await this.findAll(tenantId, { ...filters, cursor, limit: 100 });
        count += page.data.length; cursor = page.nextCursor ?? undefined;
      } while (cursor);
      return count;
    }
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
        lte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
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
