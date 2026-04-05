/**
 * Unit tests for MarginService.
 *
 * ADR-009: co-located with the service under test, Jest (backend).
 * ADR-006: all monetary assertions verify integer centavos — no floats.
 *
 * No real DB or Redis calls — PrismaService is fully mocked.
 */

import { NotFoundException } from '@nestjs/common';
import { FeeType } from '@prisma/client';
import { MarginService } from './margin.service';

// ── Prisma mock ───────────────────────────────────────────────────────────────

const mockPrisma = {
  order: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
  },
  payment: { findMany: jest.fn() },
  fee: { findMany: jest.fn() },
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildOrder(overrides: Partial<ReturnType<typeof baseOrder>> = {}): ReturnType<typeof baseOrder> {
  return { ...baseOrder(), ...overrides };
}

function baseOrder() {
  return {
    id: 'order-1',
    totalAmountCents: 10000,   // R$ 100,00
    shippingCostCents: 500,    // R$   5,00
    payments: [{ id: 'pay-1' }],
    fees: [
      { id: 'fee-1', type: FeeType.COMMISSION as FeeType, amountCents: 1000 },
    ],
    items: [
      { feeCents: 2000, quantity: 1 }, // productCost = 2000
    ],
  };
}

// ── Test suite ────────────────────────────────────────────────────────────────

describe('MarginService', () => {
  let service: MarginService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new MarginService(mockPrisma as any);
  });

  // ── calculateMargin ──────────────────────────────────────────────────────────

  describe('calculateMargin', () => {
    it('computes net margin correctly for a normal order (centavos, integers)', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(buildOrder());

      const result = await service.calculateMargin('order-1');

      // revenue=10000, fees=1000, shipping=500, cost=2000
      // netMargin = 10000 - 1000 - 500 - 2000 = 6500
      expect(result.revenueCents).toBe(10000);
      expect(result.totalFeesCents).toBe(1000);
      expect(result.shippingCostCents).toBe(500);
      expect(result.productCostCents).toBe(2000);
      expect(result.netMarginCents).toBe(6500);

      // netMarginPercent = round(6500 / 10000 * 10000) = 6500
      expect(result.netMarginPercent).toBe(6500);
    });

    it('all returned values are integers (no floating-point leakage)', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(buildOrder());

      const result = await service.calculateMargin('order-1');

      expect(Number.isInteger(result.revenueCents)).toBe(true);
      expect(Number.isInteger(result.totalFeesCents)).toBe(true);
      expect(Number.isInteger(result.shippingCostCents)).toBe(true);
      expect(Number.isInteger(result.productCostCents as number)).toBe(true);
      expect(Number.isInteger(result.netMarginCents as number)).toBe(true);
      expect(Number.isInteger(result.netMarginPercent as number)).toBe(true);
    });

    it('returns null netMarginCents and netMarginPercent when all item feeCents are zero', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(
        buildOrder({
          items: [{ feeCents: 0, quantity: 1 }],
        }),
      );

      const result = await service.calculateMargin('order-1');

      expect(result.productCostCents).toBeNull();
      expect(result.netMarginCents).toBeNull();
      expect(result.netMarginPercent).toBeNull();
    });

    it('returns null netMarginCents and netMarginPercent when items array is empty', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(
        buildOrder({ items: [] }),
      );

      const result = await service.calculateMargin('order-1');

      expect(result.productCostCents).toBeNull();
      expect(result.netMarginCents).toBeNull();
      expect(result.netMarginPercent).toBeNull();
    });

    it('product cost available: calculates margin when feeCents > 0 on items', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(
        buildOrder({
          items: [
            { feeCents: 3000, quantity: 2 }, // 6000
          ],
        }),
      );

      const result = await service.calculateMargin('order-1');

      expect(result.productCostCents).toBe(6000);
      expect(result.netMarginCents).toBe(10000 - 1000 - 500 - 6000); // 2500
    });

    it('zero revenue: netMarginPercent is null to guard against division by zero', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(
        buildOrder({
          totalAmountCents: 0,
          items: [{ feeCents: 100, quantity: 1 }],
        }),
      );

      const result = await service.calculateMargin('order-1');

      // productCostCents is set, netMarginCents is computed, but percent is null
      expect(result.productCostCents).toBe(100);
      expect(Number.isInteger(result.netMarginCents as number)).toBe(true);
      expect(result.netMarginPercent).toBeNull();
    });

    it('SHIPPING fees are excluded from totalFeesCents; COMMISSION and OTHER are included', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(
        buildOrder({
          fees: [
            { id: 'fee-commission', type: FeeType.COMMISSION, amountCents: 800 },
            { id: 'fee-shipping',   type: FeeType.SHIPPING,   amountCents: 999 }, // must be excluded
            { id: 'fee-other',      type: FeeType.OTHER,       amountCents: 200 },
          ],
        }),
      );

      const result = await service.calculateMargin('order-1');

      // Only COMMISSION (800) + OTHER (200) = 1000 counted; SHIPPING (999) ignored
      expect(result.totalFeesCents).toBe(1000);
    });

    it('feeIds in sourceIds contains IDs from ALL fee records (including SHIPPING)', async () => {
      const fees = [
        { id: 'fee-commission', type: FeeType.COMMISSION, amountCents: 800 },
        { id: 'fee-shipping',   type: FeeType.SHIPPING,   amountCents: 999 },
        { id: 'fee-other',      type: FeeType.OTHER,       amountCents: 200 },
      ];
      mockPrisma.order.findUnique.mockResolvedValue(buildOrder({ fees }));

      const result = await service.calculateMargin('order-1');

      expect(result.sourceIds.feeIds).toEqual(
        expect.arrayContaining(['fee-commission', 'fee-shipping', 'fee-other']),
      );
      expect(result.sourceIds.feeIds).toHaveLength(3);
    });

    it('sourceIds contains correct orderId and paymentIds', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(
        buildOrder({ payments: [{ id: 'pay-1' }, { id: 'pay-2' }] }),
      );

      const result = await service.calculateMargin('order-1');

      expect(result.sourceIds.orderId).toBe('order-1');
      expect(result.sourceIds.paymentIds).toEqual(['pay-1', 'pay-2']);
    });

    it('throws NotFoundException when order is not found', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(null);

      await expect(service.calculateMargin('nonexistent')).rejects.toThrow(NotFoundException);
      await expect(service.calculateMargin('nonexistent')).rejects.toThrow(
        'Order not found: nonexistent',
      );
    });

    it('netMarginPercent formula: round(netMarginCents / revenueCents * 10000)', async () => {
      // revenue=15000, fees=1500, shipping=300, cost=3000 → net=10200
      // percent = round(10200/15000*10000) = round(6800) = 6800
      mockPrisma.order.findUnique.mockResolvedValue(
        buildOrder({
          totalAmountCents: 15000,
          shippingCostCents: 300,
          fees: [{ id: 'fee-1', type: FeeType.COMMISSION, amountCents: 1500 }],
          items: [{ feeCents: 3000, quantity: 1 }],
        }),
      );

      const result = await service.calculateMargin('order-1');

      const expected = Math.round((10200 / 15000) * 10000);
      expect(result.netMarginPercent).toBe(expected);
    });
  });

  // ── calculateMarginBatch ─────────────────────────────────────────────────────

  describe('calculateMarginBatch', () => {
    it('returns empty array immediately for empty input', async () => {
      const result = await service.calculateMarginBatch([]);

      expect(result).toEqual([]);
      expect(mockPrisma.order.findMany).not.toHaveBeenCalled();
    });

    it('returns results in the same order as input IDs', async () => {
      const orders = [
        buildOrder({ id: 'order-a', totalAmountCents: 5000 }),
        buildOrder({ id: 'order-b', totalAmountCents: 8000 }),
      ];
      mockPrisma.order.findMany.mockResolvedValue(orders);

      const result = await service.calculateMarginBatch(['order-a', 'order-b']);

      expect(result[0].orderId).toBe('order-a');
      expect(result[1].orderId).toBe('order-b');
    });

    it('skips missing orders without throwing', async () => {
      // Only order-a found; order-missing is absent from DB response
      mockPrisma.order.findMany.mockResolvedValue([
        buildOrder({ id: 'order-a' }),
      ]);

      const result = await service.calculateMarginBatch(['order-a', 'order-missing']);

      expect(result).toHaveLength(1);
      expect(result[0].orderId).toBe('order-a');
    });

    it('processes multiple orders and all monetary values are integers', async () => {
      mockPrisma.order.findMany.mockResolvedValue([
        buildOrder({ id: 'order-1', totalAmountCents: 10000 }),
        buildOrder({ id: 'order-2', totalAmountCents: 20000 }),
      ]);

      const result = await service.calculateMarginBatch(['order-1', 'order-2']);

      for (const r of result) {
        expect(Number.isInteger(r.revenueCents)).toBe(true);
        expect(Number.isInteger(r.totalFeesCents)).toBe(true);
        expect(Number.isInteger(r.shippingCostCents)).toBe(true);
      }
    });

    it('SHIPPING fees excluded from totalFeesCents in batch path', async () => {
      mockPrisma.order.findMany.mockResolvedValue([
        buildOrder({
          id: 'order-1',
          fees: [
            { id: 'f1', type: FeeType.COMMISSION, amountCents: 600 },
            { id: 'f2', type: FeeType.SHIPPING,   amountCents: 400 }, // excluded
          ],
        }),
      ]);

      const [result] = await service.calculateMarginBatch(['order-1']);

      expect(result.totalFeesCents).toBe(600);
    });

    it('all 3 orders missing → returns empty result array', async () => {
      mockPrisma.order.findMany.mockResolvedValue([]);

      const result = await service.calculateMarginBatch(['x', 'y', 'z']);

      expect(result).toEqual([]);
    });
  });
});
