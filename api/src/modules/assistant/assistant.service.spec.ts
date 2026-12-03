import { KpiService } from '../financial/kpi.service';
import type { KpiResponse } from '../financial/types';
import { PrismaService } from '../prisma/prisma.service';
import { AssistantService } from './assistant.service';

describe('AssistantService', () => {
  const findUnique = jest.fn();
  const computeKpis = jest.fn();
  const count = jest.fn();
  const groupBy = jest.fn();
  const service = new AssistantService(
    { assistantDataRevision: { findUnique }, order: { count }, payment: { groupBy } } as unknown as PrismaService,
    { computeKpis } as unknown as KpiService,
  );

  const kpis: KpiResponse = {
    financialAvailable: false,
    totalRevenueCents: 10000,
    averageTicketCents: 5000,
    orderVolume: 2,
    averageMarginPercent: null,
    matchRate: 0,
    totalCommissionCents: 1200,
    totalShippingCents: 700,
    totalOtherFeesCents: 0,
    totalProductCostCents: null,
    netProfitCents: null,
    byMarketplace: [],
    computedAt: '2026-12-03T00:00:00.000Z',
  };

  beforeEach(() => {
    jest.resetAllMocks();
    findUnique.mockResolvedValue(null);
    computeKpis.mockResolvedValue(kpis);
  });

  it('uses the authenticated tenant, period and current revision to read KPIs', async () => {
    const updatedAt = new Date('2026-12-03T12:00:00.000Z');
    findUnique.mockResolvedValue({ revision: 12n, updatedAt });
    const result = await service.ask('tenant-a', 'Resumo da loja', '90');

    expect(findUnique).toHaveBeenCalledWith({
      where: { tenantId: 'tenant-a' },
      select: { revision: true, updatedAt: true },
    });
    expect(computeKpis).toHaveBeenCalledWith('tenant-a', '90', { assistantRevision: 12n });
    expect(result.periodDays).toBe(90);
    expect(result.dataUpdatedAt).toBe(updatedAt.toISOString());
    expect(result.paragraphs[0]).toMatch(/R\$\s*100,00.*2 pedidos/);
  });

  it('explains when margin is unavailable and handles accented questions', async () => {
    const result = await service.ask('tenant-a', 'Qual foi meu prejuízo?', '30');

    expect(computeKpis).toHaveBeenCalledWith('tenant-a', '30', { assistantRevision: 0n });
    expect(result.paragraphs[0]).toContain('A margem está indisponível');
    expect(result.dataUpdatedAt).toBeNull();
  });

  it('recognizes an empty reporting period', async () => {
    computeKpis.mockResolvedValue({ ...kpis, orderVolume: 0 });

    const result = await service.ask('tenant-a', 'Quais vendas eu tive?', '7');

    expect(result.paragraphs[0]).toContain('Ainda não há pedidos');
  });

  it('offers supported topics for an unknown question without reading tenant data', async () => {
    const result = await service.ask('tenant-a', 'Qual é a previsão do tempo?', '30');

    expect(result.periodDays).toBeNull();
    expect(result.paragraphs[0]).toContain('Posso ajudar');
    expect(findUnique).not.toHaveBeenCalled();
    expect(computeKpis).not.toHaveBeenCalled();
  });

  it('reports alerts for the three rules and scopes each query to the store', async () => {
    count.mockResolvedValueOnce(8).mockResolvedValueOnce(3);
    groupBy.mockResolvedValue([
      { status: 'APPROVED', _count: { _all: 3 } },
      { status: 'REJECTED', _count: { _all: 3 } },
    ]);
    const result = await service.getAlerts('tenant-a');

    expect(result.map(alert => alert.title)).toEqual([
      '50% de aprovação de pagamentos', '3 pedidos devolvidos atualizados', '8 pedidos pendentes',
    ]);
    expect(count.mock.calls.every(([query]) => query.where.tenantId === 'tenant-a')).toBe(true);
    expect(groupBy).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tenantId: 'tenant-a', order: { tenantId: 'tenant-a', deletedAt: null } }),
    }));
  });

  it('suppresses warnings for small samples and returns below the alert threshold', async () => {
    count.mockResolvedValueOnce(0).mockResolvedValueOnce(2);
    groupBy.mockResolvedValue([{ status: 'REJECTED', _count: { _all: 4 } }]);

    expect(await service.getAlerts('tenant-a')).toEqual([]);
  });
});
