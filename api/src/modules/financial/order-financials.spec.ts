import { orderFinancials } from './order-financials';
import { demoOrder } from '../demo/demo-data';

function order(overrides = {}) {
  return { totalAmountCents: 10000, shippingCostCents: 1000, productCostCents: 5000, status: 'PAID',
    fees: [{ type: 'COMMISSION', amountCents: 1300 }, { type: 'SHIPPING', amountCents: 200 }, { type: 'OTHER', amountCents: 250 }],
    items: [], payments: [{ status: 'APPROVED', amountCents: 10000 }], ...overrides } as never;
}
describe('Presentation financial consistency', () => {
  it('uses explicit costs and all shipping charges once', () => {
    const f = orderFinancials(order(), true);
    expect(f.netMarginCents).toBe(2250);
    expect(f.netMarginPercent).toBe(2250);
    expect(f.reconciliationStatus).toBe('MATCHED');
  });
  it('keeps the unvalidated official financial pilot unavailable', () => {
    const f = orderFinancials(order(), false);
    expect(f.netMarginCents).toBeNull();
    expect(f.financialBreakdown.productCostCents).toBeNull();
    expect(f.reconciliationStatus).toBeNull();
  });
  it('sums split payments and calculates the actual difference', () => {
    const f = orderFinancials(order({ payments: [{ status: 'APPROVED', amountCents: 4000 }, { status: 'APPROVED', amountCents: 5500 }] }), true);
    expect(f.reconciliationStatus).toBe('AMOUNT_MISMATCH'); expect(f.divergentAmountCents).toBe(500);
  });
  it('excludes cancelled sales from profit and reconciliation', () => {
    expect(orderFinancials(order({ status: 'CANCELLED' }), true).netMarginCents).toBeNull();
    expect(orderFinancials(order({ status: 'PENDING' }), true).reconciliationStatus).toBeNull();
  });
  it('generates all six statuses on each channel without future timestamps', () => {
    for (const channel of ['MERCADO_LIVRE', 'SHOPEE'] as const) {
      const statuses = new Set();
      for (let n = 0; n < 360; n++) {
        const o = demoOrder('demo', n, new Date(), channel);
        statuses.add(o.status);
        expect(o.productCostCents).toBeGreaterThan(0);
        const item = o.items!.create as { quantity: number; unitPriceCents: number };
        expect(item.quantity * item.unitPriceCents).toBe(o.totalAmountCents);
      }
      expect(statuses.size).toBe(6);
    }
  });
});
