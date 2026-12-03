import { Prisma } from '@prisma/client';

type FinancialOrder = Prisma.OrderGetPayload<{ include: { items: true; fees: true; payments: true } }>;

export function orderFinancials(order: FinancialOrder, available: boolean) {
  const sumFees = (type: string) => order.fees.filter(f => !f.deletedAt && f.type === type).reduce((sum, f) => sum + f.amountCents, 0);
  const marketplaceFeeCents = sumFees('COMMISSION');
  const shippingCents = order.shippingCostCents + sumFees('SHIPPING');
  const otherFeesCents = sumFees('OTHER');
  const productCostCents = available ? order.productCostCents : null;
  const eligible = ['PAID', 'SHIPPED', 'DELIVERED'].includes(order.status);
  const netMarginCents = eligible && productCostCents !== null ? order.totalAmountCents - marketplaceFeeCents - shippingCents - otherFeesCents - productCostCents : null;
  const approved = order.payments.filter(p => !p.deletedAt && p.status === 'APPROVED');
  const paid = approved.reduce((sum, p) => sum + p.amountCents, 0);
  const reconciliationStatus = !available || !eligible ? null : !approved.length ? 'UNMATCHED_SALE' as const : paid === order.totalAmountCents ? 'MATCHED' as const : 'AMOUNT_MISMATCH' as const;
  return {
    netMarginCents,
    netMarginPercent: netMarginCents !== null && order.totalAmountCents > 0 ? Math.round(netMarginCents / order.totalAmountCents * 10000) : null,
    reconciliationStatus,
    divergentAmountCents: reconciliationStatus === 'AMOUNT_MISMATCH' ? Math.abs(order.totalAmountCents - paid) : reconciliationStatus === 'UNMATCHED_SALE' ? order.totalAmountCents : 0,
    financialBreakdown: { grossRevenueCents: order.totalAmountCents, marketplaceFeeCents, shippingCents, otherFeesCents, productCostCents },
  };
}
