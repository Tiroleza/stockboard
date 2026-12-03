import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MarketplaceService {
  constructor(private readonly prisma: PrismaService) {}

  async findConnectionsByTenant(tenantId: string) {
    return this.prisma.marketplaceConnection.findMany({
      where: { tenantId, deletedAt: null },
      select: {
        id: true,
        isDemo: true,
        accountName: true,
        externalAccountId: true,
        syncStatus: true,
        requiresReconnect: true,
        lastAttemptAt: true,
        lastSyncError: true,
        recordsSynced: true,
        marketplace: true,
        lastSyncAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }
}
