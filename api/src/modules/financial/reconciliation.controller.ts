import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { randomUUID } from 'crypto';
import { MarketplaceType } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ReconciliationService } from './reconciliation.service';
import { ReconciliationStatus } from './types';

interface JwtUser {
  id: string;
  tenantId: string;
  role: string;
}

/**
 * GET /api/v1/reconciliation
 *
 * Returns reconciliation results for the authenticated tenant.
 * Optionally filtered by marketplace and/or status.
 * Response envelope follows ADR-014.
 */
@ApiTags('Reconciliation')
@ApiBearerAuth()
@Controller('reconciliation')
@UseGuards(JwtAuthGuard)
export class ReconciliationController {
  constructor(private readonly reconciliationService: ReconciliationService) {}

  @Get()
  @ApiOperation({
    summary: 'Get reconciliation results',
    description:
      'Returns order-vs-payment reconciliation for the tenant. ' +
      'Statuses: MATCHED | UNMATCHED_SALE | UNMATCHED_PAYMENT | AMOUNT_MISMATCH. ' +
      'Divergent amounts are expressed in centavos (integer).',
  })
  @ApiQuery({ name: 'marketplace', required: false, description: 'Filter by marketplace type (e.g. MERCADO_LIVRE)' })
  @ApiQuery({ name: 'status', required: false, description: 'Filter by reconciliation status' })
  async getReconciliation(
    @CurrentUser() user: JwtUser,
    @Query('marketplace') marketplace?: string,
    @Query('status') status?: string,
  ) {
    const validMarketplace = marketplace && Object.values(MarketplaceType).includes(marketplace as MarketplaceType)
      ? (marketplace as MarketplaceType)
      : undefined;

    const results = await this.reconciliationService.reconcile(user.tenantId, {
      marketplace: validMarketplace,
    });

    const validStatus = status && Object.values(ReconciliationStatus).includes(status as ReconciliationStatus)
      ? (status as ReconciliationStatus)
      : undefined;

    const filtered = validStatus ? results.filter((r) => r.status === validStatus) : results;

    // Compute summary from full results (not filtered)
    let matched = 0;
    let unmatchedSale = 0;
    let unmatchedPayment = 0;
    let amountMismatch = 0;
    let totalDivergentAmountCents = 0;
    for (const r of results) {
      if (r.status === ReconciliationStatus.MATCHED) matched++;
      else if (r.status === ReconciliationStatus.UNMATCHED_SALE) unmatchedSale++;
      else if (r.status === ReconciliationStatus.UNMATCHED_PAYMENT) unmatchedPayment++;
      else if (r.status === ReconciliationStatus.AMOUNT_MISMATCH) {
        amountMismatch++;
        totalDivergentAmountCents += r.diffCents ?? 0;
      }
    }

    return {
      data: filtered,
      meta: {
        summary: {
          totalOrders: results.length,
          matched,
          unmatchedSale,
          unmatchedPayment,
          amountMismatch,
          totalDivergentAmountCents,
        },
        requestId: randomUUID(),
        timestamp: new Date().toISOString(),
      },
    };
  }
}
