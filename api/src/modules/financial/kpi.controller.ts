import { Controller, Get, UseGuards } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { KpiService } from './kpi.service';
import { KpiResponse } from './types';

interface JwtUser {
  id: string;
  tenantId: string;
  role: string;
}

@Controller('api/v1/kpis')
@UseGuards(JwtAuthGuard)
export class KpiController {
  constructor(private readonly kpiService: KpiService) {}

  /**
   * GET /api/v1/kpis
   *
   * Returns server-computed KPIs for the authenticated tenant.
   * Values are served from Redis cache (TTL 5 min) when available — ADR-006.
   * Response envelope follows ADR-014.
   */
  @Get()
  async getKpis(
    @CurrentUser() user: JwtUser,
  ): Promise<{ data: KpiResponse; meta: { requestId: string; timestamp: string } }> {
    const kpis = await this.kpiService.computeKpis(user.tenantId);

    return {
      data: kpis,
      meta: {
        requestId: randomUUID(),
        timestamp: new Date().toISOString(),
      },
    };
  }
}
