import { Injectable, Logger } from '@nestjs/common';
import { MarketplaceConnection, MarketplaceType, OrderStatus } from '@prisma/client';

import { PrismaService } from '../../../prisma/prisma.service';
import {
  NormalizedOrder,
  NormalizedOrderItem,
} from '../../interfaces/normalized-types';
import { ShopeeAuthService } from './shopee.auth.service';

const SHOPEE_ORDER_BASE = 'https://partner.shopeemobile.com/api/v2/order';
/** Shopee max page size for order list API. */
const PAGE_SIZE = 50;

/**
 * Maps a raw Shopee order status string to the internal OrderStatus enum.
 * Unknown statuses fall through to PENDING rather than throwing, so a newly
 * introduced Shopee status does not break an entire sync cycle.
 *
 * Shopee statuses: UNPAID, READY_TO_SHIP, PROCESSED, SHIPPED, COMPLETED,
 * IN_CANCEL, CANCELLED, TO_RETURN
 */
function mapOrderStatus(shopeeStatus: string): OrderStatus {
  const map: Record<string, OrderStatus> = {
    PAID: OrderStatus.PAID,
    READY_TO_SHIP: OrderStatus.PAID,
    PROCESSED: OrderStatus.PAID,
    SHIPPED: OrderStatus.SHIPPED,
    COMPLETED: OrderStatus.DELIVERED,
    CANCELLED: OrderStatus.CANCELLED,
    IN_CANCEL: OrderStatus.CANCELLED,
    TO_RETURN: OrderStatus.CANCELLED,
    UNPAID: OrderStatus.PENDING,
  };
  return map[shopeeStatus] ?? OrderStatus.PENDING;
}

@Injectable()
export class ShopeeOrdersService {
  private readonly logger = new Logger(ShopeeOrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: ShopeeAuthService,
  ) {}

  // ── Public ──────────────────────────────────────────────────────────────────

  async fetchOrders(
    connection: MarketplaceConnection,
    since?: Date,
  ): Promise<NormalizedOrder[]> {
    const token = await this.authService.getValidToken(connection);
    const shopId = Number((connection as any).externalAccountId ?? 0);

    const orderSnList = await this.fetchOrderSnList(token, shopId, since);
    if (orderSnList.length === 0) {
      return [];
    }

    // Fetch full details in batches of up to 50 (Shopee API limit).
    const rawOrders = await this.fetchOrderDetails(token, shopId, orderSnList);
    const normalized = rawOrders.map((o: any) =>
      this.normalizeOrder(o, connection.tenantId),
    );
    await this.persistOrders(normalized);
    return normalized;
  }

  // ── Private: normalization ───────────────────────────────────────────────

  private normalizeOrder(shopeeOrder: any, tenantId: string): NormalizedOrder {
    const items: NormalizedOrderItem[] = Array.isArray(shopeeOrder.item_list)
      ? shopeeOrder.item_list.map((item: any) => this.normalizeItem(item))
      : [];

    // actual_shipping_fee is in the smallest currency unit (satang/centavos
    // equivalent depending on region). For Brazil (BRL) it is already in
    // centavos — no multiplication needed.
    const shippingCostCents =
      shopeeOrder.actual_shipping_fee != null
        ? Math.round(shopeeOrder.actual_shipping_fee)
        : 0;

    // total_amount is in the smallest currency unit for the shop's region.
    const totalAmountCents =
      shopeeOrder.total_amount != null
        ? Math.round(shopeeOrder.total_amount)
        : 0;

    return {
      orderId: String(shopeeOrder.order_sn),
      externalId: String(shopeeOrder.order_sn),
      marketplace: MarketplaceType.SHOPEE,
      tenantId,
      status: mapOrderStatus(shopeeOrder.order_status ?? ''),
      items,
      totalAmountCents,
      shippingCostCents,
      createdAt: shopeeOrder.create_time
        ? new Date(shopeeOrder.create_time * 1000) // Shopee uses Unix seconds
        : new Date(),
    };
  }

  private normalizeItem(shopeeItem: any): NormalizedOrderItem {
    // item_price is in smallest currency unit.
    return {
      externalId: String(shopeeItem.item_id ?? shopeeItem.model_id ?? ''),
      title: shopeeItem.item_name ?? '',
      quantity: shopeeItem.model_quantity_purchased ?? 1,
      unitPriceCents: Math.round(shopeeItem.model_discounted_price ?? shopeeItem.item_price ?? 0),
      // Shopee does not surface per-item fee breakdowns in order detail;
      // commission is available only via escrow — never fabricate here.
      feeCents: 0,
    };
  }

  // ── Private: persistence ─────────────────────────────────────────────────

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

        // Replace all items on each upsert to keep them in sync with Shopee.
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

  // ── Private: Shopee API calls ────────────────────────────────────────────

  /**
   * Fetch the list of order_sn (order serial numbers) for the given time window.
   * Shopee paginates order list via cursor-based pagination.
   */
  private async fetchOrderSnList(
    token: string,
    shopId: number,
    since?: Date,
  ): Promise<string[]> {
    const orderSnList: string[] = [];
    let cursor = '';
    let hasMore = true;

    const partnerId = this.authService.getPartnerId();
    const timeFrom = since
      ? Math.floor(since.getTime() / 1000)
      : Math.floor((Date.now() - 30 * 24 * 60 * 60 * 1000) / 1000); // default: 30 days back
    const timeTo = Math.floor(Date.now() / 1000);

    while (hasMore) {
      const path = '/api/v2/order/get_order_list';
      const timestamp = Math.floor(Date.now() / 1000);
      const sign = this.authService.generateSignature(path, timestamp);

      const params = new URLSearchParams({
        partner_id: String(partnerId),
        timestamp: String(timestamp),
        sign,
        access_token: token,
        shop_id: String(shopId),
        time_range_field: 'create_time',
        time_from: String(timeFrom),
        time_to: String(timeTo),
        page_size: String(PAGE_SIZE),
        response_optional_fields: 'order_status',
      });

      if (cursor) {
        params.set('cursor', cursor);
      }

      const url = `${SHOPEE_ORDER_BASE}/get_order_list?${params.toString()}`;
      const response = await fetch(url, {
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        const body = await response.text().catch(() => '');
        this.logger.error({
          message: 'Shopee get_order_list failed',
          module: 'ShopeeOrdersService',
          marketplace: 'SHOPEE',
          endpoint: url,
          httpStatus: response.status,
          responseBody: body.slice(0, 1024),
        });
        throw new Error(`Shopee orders list API error: HTTP ${response.status}`);
      }

      const data: any = await response.json();

      if (data.error && data.error !== '') {
        this.logger.error({
          message: 'Shopee get_order_list returned API error',
          module: 'ShopeeOrdersService',
          marketplace: 'SHOPEE',
          shopeeError: data.error,
          shopeeMessage: data.message,
        });
        throw new Error(`Shopee orders list error: ${data.error} — ${data.message}`);
      }

      const page: any[] = data.response?.order_list ?? [];
      orderSnList.push(...page.map((o: any) => o.order_sn));

      cursor = data.response?.next_cursor ?? '';
      hasMore = data.response?.more === true && cursor !== '';
    }

    return orderSnList;
  }

  /**
   * Fetch full order details for a batch of order_sn values.
   * Shopee allows up to 50 order_sn per request.
   */
  private async fetchOrderDetails(
    token: string,
    shopId: number,
    orderSnList: string[],
  ): Promise<any[]> {
    const results: any[] = [];
    const partnerId = this.authService.getPartnerId();

    for (let i = 0; i < orderSnList.length; i += PAGE_SIZE) {
      const batch = orderSnList.slice(i, i + PAGE_SIZE);
      const path = '/api/v2/order/get_order_detail';
      const timestamp = Math.floor(Date.now() / 1000);
      const sign = this.authService.generateSignature(path, timestamp);

      const params = new URLSearchParams({
        partner_id: String(partnerId),
        timestamp: String(timestamp),
        sign,
        access_token: token,
        shop_id: String(shopId),
        order_sn_list: batch.join(','),
        response_optional_fields: 'item_list,actual_shipping_fee,total_amount',
      });

      const url = `${SHOPEE_ORDER_BASE}/get_order_detail?${params.toString()}`;
      const response = await fetch(url, {
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        const body = await response.text().catch(() => '');
        this.logger.error({
          message: 'Shopee get_order_detail failed',
          module: 'ShopeeOrdersService',
          marketplace: 'SHOPEE',
          endpoint: url,
          httpStatus: response.status,
          responseBody: body.slice(0, 1024),
        });
        throw new Error(`Shopee orders detail API error: HTTP ${response.status}`);
      }

      const data: any = await response.json();

      if (data.error && data.error !== '') {
        this.logger.error({
          message: 'Shopee get_order_detail returned API error',
          module: 'ShopeeOrdersService',
          marketplace: 'SHOPEE',
          shopeeError: data.error,
          shopeeMessage: data.message,
        });
        throw new Error(`Shopee orders detail error: ${data.error} — ${data.message}`);
      }

      const orders: any[] = data.response?.order_list ?? [];
      results.push(...orders);
    }

    return results;
  }
}
