import { Injectable } from '@nestjs/common';
import { KpiService } from '../financial/kpi.service';
import { PrismaService } from '../prisma/prisma.service';
import { getAssistantTopic, renderInsight } from './insight-rules';

const day = 86_400_000;
const approvalThreshold = 50;
const minimumDecisions = 5;
const minimumReturns = 3;

@Injectable()
export class AssistantService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly kpis: KpiService,
  ) {}

  async getAlerts(tenantId: string) {
    const now = Date.now();
    const orderScope = { tenantId, deletedAt: null };
    const [pending, decisions, returns] = await Promise.all([
      this.prisma.order.count({ where: { ...orderScope, status: 'PENDING' } }),
      this.prisma.payment.groupBy({
        by: ['status'],
        where: {
          tenantId, deletedAt: null,
          status: { in: ['APPROVED', 'REJECTED'] },
          createdAt: { gte: new Date(now - 7 * day), lte: new Date(now) },
          order: orderScope,
        },
        _count: { _all: true },
      }),
      this.prisma.order.count({
        where: {
          ...orderScope, status: 'RETURNED',
          updatedAt: { gte: new Date(now - day), lte: new Date(now) },
        },
      }),
    ]);

    const alerts: Array<{ id: string; title: string; message: string; level: 'info' | 'warning' }> = [];
    const approved = decisions.find(row => row.status === 'APPROVED')?._count._all ?? 0;
    const total = decisions.reduce((sum, row) => sum + row._count._all, 0);

    if (total >= minimumDecisions && approved * 100 <= total * approvalThreshold) {
      const percent = Math.round(approved * 100 / total);
      alerts.push({
        id: `approval:${approved}:${total}`,
        title: `${percent}% de aprovação de pagamentos`,
        message: `${approved} de ${total} pagamentos aprovados ou recusados, registrados nos últimos 7 dias, foram aprovados. Confira se as recusas se concentram em um canal ou meio de pagamento.`,
        level: 'warning',
      });
    }
    if (returns >= minimumReturns) {
      alerts.push({
        id: `returns:${returns}`,
        title: `${returns} pedidos devolvidos atualizados`,
        message: 'Esses pedidos tiveram atualização nas últimas 24 horas. Confira se as devoluções se concentram em um produto ou lote.',
        level: 'warning',
      });
    }
    if (pending > 0) {
      alerts.push({
        id: `pending:${pending}`,
        title: pending === 1 ? '1 pedido pendente' : `${pending} pedidos pendentes`,
        message: 'Confira os pedidos com pagamento pendente e identifique os que estão há mais tempo nesse status.',
        level: 'info',
      });
    }
    return alerts;
  }

  async ask(tenantId: string, message: string, period: '7' | '30' | '90') {
    const topic = getAssistantTopic(message);
    if (!topic) {
      return {
        paragraphs: ['Posso ajudar com um resumo da loja, vendas por canal, margem, taxas e repasses. Escolha uma sugestão ou escreva uma pergunta sobre um desses temas.'],
        periodDays: null,
        dataUpdatedAt: null,
      };
    }

    const revision = await this.prisma.assistantDataRevision.findUnique({
      where: { tenantId },
      select: { revision: true, updatedAt: true },
    });
    const data = await this.kpis.computeKpis(tenantId, period, { assistantRevision: revision?.revision ?? 0n });
    return {
      paragraphs: renderInsight(topic, data),
      periodDays: Number(period),
      dataUpdatedAt: revision?.updatedAt.toISOString() ?? null,
    };
  }
}
