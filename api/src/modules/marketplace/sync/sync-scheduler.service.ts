import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { MarketplaceType } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import { QueueService } from '../../queue/queue.service';

/** Sync interval: every 30 minutes (ADR-005, RNF-013). */
const SYNC_INTERVAL_MS = 30 * 60 * 1000; // 1_800_000 ms

/**
 * Scheduler responsible for periodically enqueuing sync jobs for every active
 * marketplace connection.
 *
 * ADR-005: sync is performed via BullMQ jobs (not in-request), and always
 * incremental (the job processor is responsible for passing `lastSyncAt`).
 * RNF-013: maximum sync frequency is every 30 minutes.
 * ADR-011: structured log entries are emitted on every tick.
 */
@Injectable()
export class SyncSchedulerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SyncSchedulerService.name);
  private intervalHandle: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly queueService: QueueService,
  ) {}

  onModuleInit(): void {
    this.intervalHandle = setInterval(
      () => void this.tick(),
      SYNC_INTERVAL_MS,
    );

    this.logger.log({
      message: `Sync scheduler started — interval ${SYNC_INTERVAL_MS / 1000}s`,
      module: 'SyncSchedulerService',
    });
  }

  onModuleDestroy(): void {
    if (this.intervalHandle !== null) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }

    this.logger.log({
      message: 'Sync scheduler stopped',
      module: 'SyncSchedulerService',
    });
  }

  // Private

  /**
   * Called on every scheduled tick.
   * Queries all active MarketplaceConnections and enqueues one BullMQ sync job
   * per connection. Errors are caught and logged so that a single bad connection
   * record does not prevent other tenants from being scheduled (ADR-012).
   */
  private async tick(): Promise<void> {
    this.logger.log({
      message: 'Sync scheduler tick — loading active connections',
      module: 'SyncSchedulerService',
    });

    let connections: { id: string; tenantId: string; marketplace: MarketplaceType; externalAccountId: string | null }[];

    try {
      connections = await this.prisma.marketplaceConnection.findMany({
        where: { deletedAt: null, requiresReconnect: false, isDemo: false },
        select: { id: true, tenantId: true, marketplace: true, externalAccountId: true },
      });
    } catch (err) {
      this.logger.error({
        message: 'Sync scheduler tick failed — could not load connections',
        module: 'SyncSchedulerService',
        error: (err as Error).message,
      });
      return;
    }

    this.logger.log({
      message: `Sync scheduler tick — enqueuing ${connections.length} sync jobs`,
      module: 'SyncSchedulerService',
      connectionCount: connections.length,
    });

    for (const connection of connections) {
      try {
        await this.queueService.enqueueSync(
          connection.tenantId,
          connection.marketplace,
          connection.id,
          connection.externalAccountId ?? undefined,
        );
      } catch (err) {
        // Log the failure but continue so other connections are still scheduled.
        this.logger.error({
          message: 'Failed to enqueue sync job for connection',
          module: 'SyncSchedulerService',
          connectionId: connection.id,
          tenantId: connection.tenantId,
          marketplace: connection.marketplace,
          error: (err as Error).message,
        });
      }
    }
  }
}
