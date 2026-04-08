import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { randomUUID } from 'crypto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { KpiService } from './kpi.service';
import { KpiResponse, TimelineResponse } from './types';

interface JwtUser {
  id: string;
  tenantId: string;
  role: string;
}

@ApiTags('KPIs')
@ApiBearerAuth()
@Controller('kpis')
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
  /**
   * GET /api/v1/kpis/timeline
   *
   * Returns daily revenue grouped by marketplace for the requested period.
   * Every date in the range is present (days without orders have an empty byMarketplace array).
   * Values served from Redis cache (TTL 5 min) — ADR-006.
   * Response envelope follows ADR-014.
   */
  @Get('timeline')
  @ApiOperation({ summary: 'Get revenue timeline' })
  async getTimeline(
    @CurrentUser() user: JwtUser,
    @Query('period') period: string = '30',
  ): Promise<{ data: TimelineResponse; meta: { requestId: string; timestamp: string } }> {
    const timeline = await this.kpiService.computeTimeline(user.tenantId, period);
    return {
      data: timeline,
      meta: { requestId: randomUUID(), timestamp: new Date().toISOString() },
    };
  }

  @Get()
  @ApiOperation({
    summary: 'Get tenant KPIs',
    description:
      'Returns server-side computed KPI metrics (GMV, net profit, margin, ticket) ' +
      'served from Redis cache (TTL 5 min). All monetary values are in centavos (integer).',
  })
  async getKpis(
    @CurrentUser() user: JwtUser,
    @Query('period') period: string = '30',
  ): Promise<{ data: KpiResponse; meta: { requestId: string; timestamp: string } }> {
    const kpis = await this.kpiService.computeKpis(user.tenantId, period);

    return {
      data: kpis,
      meta: {
        requestId: randomUUID(),
        timestamp: new Date().toISOString(),
      },
    };
  }
}
