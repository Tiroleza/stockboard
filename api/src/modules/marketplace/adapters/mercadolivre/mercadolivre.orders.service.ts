import { Injectable, Logger } from '@nestjs/common';
import { MarketplaceConnection, MarketplaceType, OrderStatus } from '@prisma/client';

import { PrismaService } from '../../../prisma/prisma.service';
import {
  NormalizedOrder,
  NormalizedOrderItem,
} from '../../interfaces/normalized-types';
import { MercadoLivreAuthService } from './mercadolivre.auth.service';

const ML_API_BASE = 'https://api.mercadolibre.com';
const PAGE_LIMIT = 50;

/**
 * Maps a raw Mercado Livre order status string to the internal OrderStatus enum.
 * Unknown statuses fall through to PENDING rather than throwing, so a newly
 * introduced ML status does not break an entire sync cycle.
 */
function mapOrderStatus(mlStatus: string): OrderStatus {
  const map: Record<string, OrderStatus> = {
    paid: OrderStatus.PAID,
    shipped: OrderStatus.SHIPPED,
    delivered: OrderStatus.DELIVERED,
    cancelled: OrderStatus.CANCELLED,
  };
  return map[mlStatus] ?? OrderStatus.PENDING;
}

@Injectable()
export class MercadoLivreOrdersService {
  private readonly logger = new Logger(MercadoLivreOrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: MercadoLivreAuthService,
  ) {}

  // Public

  async fetchOrders(
    connection: MarketplaceConnection,
    since?: Date,
  ): Promise<NormalizedOrder[]> {
    const token = await this.authService.getValidToken(connection);
    if (!connection.externalAccountId) throw new Error('Reconecte a conta para identificar o vendedor');
    const rawOrders = await this.fetchAllPages(token, connection.externalAccountId, since);
    const normalized = rawOrders.map((o: any) =>
      this.normalizeOrder(o, connection.tenantId),
    );
    await this.persistOrders(normalized);
    return normalized;
  }

  // Private: normalization

  private normalizeOrder(mlOrder: any, tenantId: string): NormalizedOrder {
    const items: NormalizedOrderItem[] = Array.isArray(mlOrder.order_items)
      ? mlOrder.order_items.map((item: any) => this.normalizeItem(item))
      : [];

    const shippingCostCents =
      mlOrder.shipping?.cost != null
        ? Math.round(mlOrder.shipping.cost * 100)
        : 0;

    return {
      // orderId is assigned after upsert; we use externalId as a stable
      // placeholder until persist() resolves the internal DB id.
      orderId: String(mlOrder.id),
      externalId: String(mlOrder.id),
      marketplace: MarketplaceType.MERCADO_LIVRE,
      tenantId,
      status: mapOrderStatus(mlOrder.status ?? ''),
      items,
      totalAmountCents: Math.round((mlOrder.total_amount ?? 0) * 100),
      shippingCostCents,
      createdAt: mlOrder.date_created
        ? new Date(mlOrder.date_created)
        : new Date(),
    };
  }

  private normalizeItem(mlItem: any): NormalizedOrderItem {
    return {
      externalId: String(mlItem.item?.id ?? mlItem.item_id ?? ''),
      title: mlItem.item?.title ?? mlItem.title ?? '',
      quantity: mlItem.quantity ?? 1,
      unitPriceCents: Math.round((mlItem.unit_price ?? 0) * 100),
      feeCents: Math.round((mlItem.sale_fee ?? 0) * 100),
    };
  }

  // Private: persistence

  private async persistOrders(orders: NormalizedOrder[]): Promise<void> {
    for (const order of orders) {
      await this.prisma.$transaction(async (tx) => {
        const persisted = await tx.order.upsert({
          where: {
            tenantId_marketplace_externalId: {
              tenantId: order.tenantId,
              marketplace: order.marketplace,
              externalId: order.externalId,
            },
          },
          create: {
            tenantId: order.tenantId,
            marketplace: order.marketplace,
            externalId: order.externalId,
            status: order.status as OrderStatus,
            totalAmountCents: order.totalAmountCents,
            shippingCostCents: order.shippingCostCents,
            createdAt: order.createdAt,
          },
          update: {
            status: order.status as OrderStatus,
            totalAmountCents: order.totalAmountCents,
            shippingCostCents: order.shippingCostCents,
          },
        });

        // Replace all items on each upsert to keep them in sync with ML.
        await tx.orderItem.deleteMany({ where: { orderId: persisted.id } });

        if (order.items.length > 0) {
          await tx.orderItem.createMany({
            data: order.items.map((item) => ({
              orderId: persisted.id,
              externalId: item.externalId,
              title: item.title,
              quantity: item.quantity,
              unitPriceCents: item.unitPriceCents,
              feeCents: item.feeCents,
            })),
          });
        }

        // Reflect the real DB id back onto the normalized object so callers
        // that inspect orderId after fetchOrders() get the internal id.
        order.orderId = persisted.id;
      });
    }
  }

  // Private: pagination

  private async fetchAllPages(token: string, sellerId: string, since?: Date): Promise<any[]> {
    const results: any[] = [];
    const until = new Date().toISOString();
    let offset = 0;
    let hasMore = true;

    while (hasMore) {
      const url = this.buildSearchUrl(offset, sellerId, since);
      url.searchParams.set('order.date_last_updated.to', until);
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(20000),
      });

      if (!response.ok) {
        const body = await response.text();
        this.logger.error(
          `ML orders fetch failed — status=${response.status} offset=${offset} body=${body}`,
        );
        throw new Error(
          `Mercado Livre orders API error: HTTP ${response.status}`,
        );
      }

      const data: any = await response.json();
      if (!Array.isArray(data.results)) throw new Error('Resposta de pedidos inválida');
      const page: any[] = data.results;
      results.push(...page);

      const paging = data.paging ?? {};
      const total: number = paging.total ?? page.length;
      if (page.length === 0 && offset < total) throw new Error('Paginação incompleta do Mercado Livre');
      offset += page.length;
      if (offset >= 10000 && offset < total) throw new Error('Volume acima do limite do piloto; divida a importação em janelas menores');
      hasMore = page.length === PAGE_LIMIT && offset < total;
    }

    return results;
  }

  private buildSearchUrl(offset: number, sellerId: string, since?: Date): URL {
    const params = new URLSearchParams({
      seller: sellerId,
      sort: 'date_asc',
      limit: String(PAGE_LIMIT),
      offset: String(offset),
    });

    if (since) {
      params.set('order.date_last_updated.from', since.toISOString());
    }

    return new URL(`${ML_API_BASE}/orders/search?${params.toString()}`);
  }
}
