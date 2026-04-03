import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MarketplaceService {
  constructor(private readonly prisma: PrismaService) {}

  async findConnectionsByTenant(tenantId: string) {
    return (this.prisma as any).marketplaceConnection.findMany({
      where: { tenantId },
      select: {
        id: true,
        marketplace: true,
        lastSyncAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }
}
