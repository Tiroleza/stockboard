import { Module } from '@nestjs/common';
import { MarginService } from './margin.service';
import { ReconciliationService } from './reconciliation.service';
import { KpiService } from './kpi.service';
import { KpiController } from './kpi.controller';
import { ReconciliationController } from './reconciliation.controller';

/**
 * FinancialModule — core financial engine for StockBoard.
 *
 * This module is marketplace-agnostic: it operates on normalized data
 * already persisted in the database (Order, Payment, Fee tables).
 * It never calls marketplace APIs directly — ADR-002.
 *
 * PrismaModule and RedisModule are @Global() so they do not need
 * to be explicitly imported here.
 *
 * Exported services are consumed by:
 *   - sync processors (KpiService.invalidateCache after sync)
 *   - alert jobs (KpiService.computeKpis for threshold checks)
 *   - report generation (MarginService.calculateMarginBatch)
 */
@Module({
  controllers: [KpiController, ReconciliationController],
  providers: [MarginService, ReconciliationService, KpiService],
  exports: [MarginService, ReconciliationService, KpiService],
})
export class FinancialModule {}
