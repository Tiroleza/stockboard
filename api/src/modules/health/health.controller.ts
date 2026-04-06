import {
  Controller,
  Get,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

type ComponentStatus = 'up' | 'down';

interface HealthResponse {
  status: 'ok' | 'degraded';
  uptime: number;
  timestamp: string;
  checks: {
    database: ComponentStatus;
    redis: ComponentStatus;
  };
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
   * Does NOT expose sensitive internal state (connection strings, stack traces).
   */
  @Get()
  async check(): Promise<HealthResponse> {
    const [dbOk, redisOk] = await Promise.all([
      this.checkDatabase(),
      this.redis.ping(),
    ]);

    const allHealthy = dbOk && redisOk;

    const response: HealthResponse = {
      status: allHealthy ? 'ok' : 'degraded',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      checks: {
        database: dbOk ? 'up' : 'down',
        redis: redisOk ? 'up' : 'down',
      },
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
