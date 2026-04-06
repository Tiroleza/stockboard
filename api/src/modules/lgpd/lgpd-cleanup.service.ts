import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Grace period before hard-deleting soft-deleted records (ADR-007). */
const GRACE_PERIOD_DAYS = 30;

/** Run cleanup every 24 hours. */
const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;

/**
 * LGPD compliance scheduler — permanently removes soft-deleted records
 * whose grace period has expired.
 *
 * ADR-007: User data must be physically deleted after the 30-day grace period.
 * ADR-004: Physical deletion is permitted for LGPD-mandated account removal.
 *
 * Two-pass approach:
 *   Pass 1 — Delete individual records whose own deletedAt has expired
 *            (fees, payments, orders, connections, users).
 *   Pass 2 — For tenants where ALL users are hard-deleted (no users left),
 *            cascade-delete the entire tenant and all remaining children.
 *            This covers data (orders, payments, fees) that belongs to the
 *            tenant but was not individually soft-deleted.
 *
 * Deletion order respects foreign key constraints (children first, parents last).
 * Uses a transaction so the entire batch is atomic.
 */
@Injectable()
export class LgpdCleanupService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LgpdCleanupService.name);
  private intervalHandle: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit(): void {
    // Run once on startup, then on interval
    void this.cleanup();
    this.intervalHandle = setInterval(
      () => void this.cleanup(),
      CLEANUP_INTERVAL_MS,
    );

    this.logger.log({
      message: `LGPD cleanup scheduler started — interval ${CLEANUP_INTERVAL_MS / 1000}s, grace period ${GRACE_PERIOD_DAYS}d`,
      module: 'LgpdCleanupService',
    });
  }

  onModuleDestroy(): void {
    if (this.intervalHandle !== null) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }

    this.logger.log({
      message: 'LGPD cleanup scheduler stopped',
      module: 'LgpdCleanupService',
    });
  }

  async cleanup(): Promise<void> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - GRACE_PERIOD_DAYS);

    this.logger.log({
      message: 'LGPD cleanup started',
      module: 'LgpdCleanupService',
      cutoffDate: cutoffDate.toISOString(),
    });

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const deletedAt = { lt: cutoffDate };

        // ── Pass 1: Delete records with their own expired deletedAt ────────

        // Children first, parents last
        const orderItems = await tx.orderItem.deleteMany({
          where: { order: { deletedAt } },
        });

        const fees = await tx.fee.deleteMany({ where: { deletedAt } });
        const payments = await tx.payment.deleteMany({ where: { deletedAt } });
        const orders = await tx.order.deleteMany({ where: { deletedAt } });
        const connections = await tx.marketplaceConnection.deleteMany({
          where: { deletedAt },
        });

        // Hard-delete users whose grace period expired
        const users = await tx.user.deleteMany({ where: { deletedAt } });

        // ── Pass 2: Cascade-delete orphaned tenants ───────────────────────
        // A tenant is orphaned when it has zero remaining users (all were
        // hard-deleted above or previously). This ensures that tenant-owned
        // data (orders, payments, fees) that was never individually
        // soft-deleted is also permanently removed.

        const orphanedTenants = await tx.tenant.findMany({
          where: {
            users: { none: {} },
          },
          select: { id: true },
        });

        const orphanTenantIds = orphanedTenants.map((t) => t.id);
        let cascadeOrderItems = 0;
        let cascadeFees = 0;
        let cascadePayments = 0;
        let cascadeOrders = 0;
        let cascadeConnections = 0;
        let cascadeAuditLogs = 0;
        let cascadeTenants = 0;

        if (orphanTenantIds.length > 0) {
          const tenantFilter = { tenantId: { in: orphanTenantIds } };

          // Delete children of orphaned tenants (order matters for FKs)
          const oi = await tx.orderItem.deleteMany({
            where: { order: tenantFilter },
          });
          cascadeOrderItems = oi.count;

          const f = await tx.fee.deleteMany({ where: tenantFilter });
          cascadeFees = f.count;

          const p = await tx.payment.deleteMany({ where: tenantFilter });
          cascadePayments = p.count;

          const o = await tx.order.deleteMany({ where: tenantFilter });
          cascadeOrders = o.count;

          const c = await tx.marketplaceConnection.deleteMany({ where: tenantFilter });
          cascadeConnections = c.count;

          const a = await tx.auditLog.deleteMany({ where: tenantFilter });
          cascadeAuditLogs = a.count;

          const t = await tx.tenant.deleteMany({
            where: { id: { in: orphanTenantIds } },
          });
          cascadeTenants = t.count;
        }

        return {
          pass1: {
            orderItems: orderItems.count,
            fees: fees.count,
            payments: payments.count,
            orders: orders.count,
            connections: connections.count,
            users: users.count,
          },
          pass2: {
            orphanedTenants: cascadeTenants,
            orderItems: cascadeOrderItems,
            fees: cascadeFees,
            payments: cascadePayments,
            orders: cascadeOrders,
            connections: cascadeConnections,
            auditLogs: cascadeAuditLogs,
          },
        };
      });

      const pass1Total = Object.values(result.pass1).reduce((a, b) => a + b, 0);
      const pass2Total = Object.values(result.pass2).reduce((a, b) => a + b, 0);

      this.logger.log({
        message: 'LGPD cleanup completed',
        module: 'LgpdCleanupService',
        cutoffDate: cutoffDate.toISOString(),
        totalDeleted: pass1Total + pass2Total,
        pass1: result.pass1,
        pass2: result.pass2,
      });
    } catch (err) {
      this.logger.error({
        message: 'LGPD cleanup failed',
        module: 'LgpdCleanupService',
        error: (err as Error).message,
      });
    }
  }
}
