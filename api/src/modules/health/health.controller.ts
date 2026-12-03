import {
  Controller,
  Get,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { MarketplaceType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

type ComponentStatus = 'up' | 'down' | 'disabled';

interface SyncStatus {
  marketplace: MarketplaceType;
  lastSyncAt: string | null;
}

interface HealthResponse {
  status: 'ok' | 'degraded';
  uptime: number;
  timestamp: string;
  checks: {
    database: ComponentStatus;
    redis: ComponentStatus;
  };
  sync: SyncStatus[];
}

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /**
   * Health probe endpoint (ADR-011).
   * Returns 200 when all components are healthy, 503 when any is degraded.
   * Includes last_sync_at per marketplace for observability.
   * Does NOT expose sensitive internal state (connection strings, stack traces).
   */
  @Get()
  async check(): Promise<HealthResponse> {
    const marketplaces = Object.values(MarketplaceType);

    const [dbOk, redisOk, syncMap] = await Promise.all([
      this.checkDatabase(),
      this.redis.ping(),
      this.redis.getAllLastSyncAt(marketplaces).catch((): Record<string, string | null> => ({})),
    ]);

    const sync: SyncStatus[] = marketplaces.map((marketplace) => ({
      marketplace,
      lastSyncAt: syncMap[marketplace] ?? null,
    }));

    const redisConfigured = Boolean(process.env.REDIS_URL);
    const allHealthy = dbOk && (!redisConfigured || redisOk);

    const response: HealthResponse = {
      status: allHealthy ? 'ok' : 'degraded',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      checks: {
        database: dbOk ? 'up' : 'down',
        redis: !redisConfigured ? 'disabled' : redisOk ? 'up' : 'down',
      },
      sync,
    };

    if (!allHealthy) {
      throw new HttpException(response, HttpStatus.SERVICE_UNAVAILABLE);
    }

    return response;
  }

  private async checkDatabase(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}
