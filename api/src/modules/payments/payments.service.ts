import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

interface FindAllParams {
  cursor?: string;
  limit?: number;
  marketplace?: string;
  status?: string;
}

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(tenantId: string, params: FindAllParams) {
    const { cursor, limit = 20, marketplace, status } = params;
    const take = Math.min(limit, 100);

    const where: Record<string, unknown> = {
      tenantId,
      deletedAt: null,
      ...(marketplace ? { marketplace } : {}),
      ...(status ? { status } : {}),
    };

    const items = await (this.prisma as any).payment.findMany({
      where,
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      orderBy: { id: 'asc' },
    });

    const hasNextPage = items.length > take;
    const data = hasNextPage ? items.slice(0, take) : items;
    const nextCursor = hasNextPage ? data[data.length - 1].id : null;

    return { data, nextCursor };
  }

  async countByTenant(
    tenantId: string,
    filters: { marketplace?: string; status?: string },
  ): Promise<number> {
    const where: Record<string, unknown> = {
      tenantId,
      deletedAt: null,
      ...(filters.marketplace ? { marketplace: filters.marketplace } : {}),
      ...(filters.status ? { status: filters.status } : {}),
    };

    return (this.prisma as any).payment.count({ where });
  }
}
