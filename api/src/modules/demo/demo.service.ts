import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { MarketplaceType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { demoOrder } from './demo-data';

@Injectable()
export class DemoService {
  constructor(private readonly prisma: PrismaService, private readonly redis: RedisService) {}

  async status(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    return { data: { isDemo: tenant?.isDemo ?? false } };
  }

  async sync(tenantId: string, marketplace: MarketplaceType) {
    if (!['MERCADO_LIVRE', 'SHOPEE'].includes(marketplace)) throw new BadRequestException('Canal inválido');
    const tenant = await this.prisma.tenant.findFirst({ where: { id: tenantId, isDemo: true, deletedAt: null } });
    if (!tenant) throw new NotFoundException('Empresa demonstrativa não encontrada');
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      // Row lock serializes concurrent clicks and enforces a short cooldown.
      await tx.$queryRaw`SELECT id FROM tenants WHERE id = ${tenantId} FOR UPDATE`;
      const connection = await tx.marketplaceConnection.findFirst({ where: { tenantId, marketplace, isDemo: true, deletedAt: null } });
      if (!connection) throw new NotFoundException('Canal demonstrativo não encontrado');
      if (connection.lastAttemptAt && now.getTime() - connection.lastAttemptAt.getTime() < 5000) throw new BadRequestException('Aguarde alguns segundos antes de atualizar novamente');
      for (let i = 0; i < 3; i++) {
        const data = demoOrder(tenantId, i + 8, now, marketplace);
        data.externalId = `DEMO-LIVE-${randomUUID()}`;
        await tx.order.create({ data });
      }
      await tx.marketplaceConnection.update({ where: { id: connection.id }, data: { lastSyncAt: now, lastAttemptAt: now, recordsSynced: 3, syncStatus: 'SUCCEEDED' } });
    });
    await this.redis.invalidateKpiCache(tenantId);
    return { data: { recordsSynced: 3, simulated: true } };
  }
}
