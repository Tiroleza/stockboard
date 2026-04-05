/**
 * Contract tests for the Shopee adapter.
 *
 * ADR-009: These tests validate that every output of the adapter conforms to
 * the NormalizedOrder / NormalizedFinancials / MarketplaceAdapter interface
 * contracts. All HTTP calls are mocked with realistic fixtures stored in
 * __fixtures__/ — no real marketplace API is ever contacted.
 *
 * ADR-006: All monetary values are verified to be integers (centavos).
 * ADR-005: feeCents=0 on items (Shopee does not surface per-item fees in
 * order detail) and paidAt=null on payments (no explicit payment timestamp
 * in escrow_detail) — never fabricated.
 */

import { createHmac } from 'crypto';
import { z } from 'zod';

import { ShopeeOrdersService } from './shopee.orders.service';
import { ShopeeFinancialsService } from './shopee.financials.service';
import { ShopeeWebhookService } from './shopee.webhook.service';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const orderListFixture = require('./__fixtures__/shopee-order-list-response.json') as {
  error: string;
  response: { order_list: any[]; more: boolean; next_cursor: string };
};
// eslint-disable-next-line @typescript-eslint/no-var-requires
const orderDetailFixture = require('./__fixtures__/shopee-order-detail-response.json') as {
  error: string;
  response: { order_list: any[] };
};
// eslint-disable-next-line @typescript-eslint/no-var-requires
const escrowDetailFixture = require('./__fixtures__/shopee-escrow-detail-response.json') as {
  error: string;
  response: { order_sn: string; order_income: any };
};
// eslint-disable-next-line @typescript-eslint/no-var-requires
const webhookFixture = require('./__fixtures__/shopee-webhook-payload.json') as {
  code: number;
  timestamp: number;
  shop_id: number;
  data: { ordersn?: string; status?: string };
};

// ── Zod contract schemas ────────────────────────────────────────────────────
// These schemas mirror the TypeScript interfaces in normalized-types.ts and
// exist purely to validate the shape of adapter output at runtime during tests.

const NormalizedOrderItemSchema = z.object({
  externalId: z.string(),
  title: z.string(),
  quantity: z.number().int().positive(),
  unitPriceCents: z.number().int(),
  feeCents: z.number().int(),
});

const NormalizedOrderSchema = z.object({
  orderId: z.string(),
  externalId: z.string(),
  marketplace: z.enum(['MERCADO_LIVRE', 'SHOPEE', 'AMAZON', 'MAGAZINE_LUIZA']),
  tenantId: z.string(),
  status: z.enum(['PENDING', 'PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED']),
  items: z.array(NormalizedOrderItemSchema),
  totalAmountCents: z.number().int(),
  shippingCostCents: z.number().int(),
  createdAt: z.date(),
});

const NormalizedPaymentSchema = z.object({
  paymentId: z.string(),
  externalId: z.string(),
  orderId: z.string(),
  amountCents: z.number().int(),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'REFUNDED']),
  paidAt: z.date().nullable(),
});

const NormalizedFeeSchema = z.object({
  type: z.enum(['COMMISSION', 'SHIPPING', 'OTHER']),
  amountCents: z.number().int().nonnegative(),
  description: z.string(),
});

const NormalizedFinancialsSchema = z.object({
  payments: z.array(NormalizedPaymentSchema),
  fees: z.array(NormalizedFeeSchema),
});

// ── Shared test fixture ─────────────────────────────────────────────────────

const MOCK_TENANT_ID = 'tenant_shptest0001';
const MOCK_WEBHOOK_SECRET = 'test-shopee-webhook-secret';

const mockConnection = {
  id: 'conn_shptest0001',
  tenantId: MOCK_TENANT_ID,
  marketplace: 'SHOPEE' as const,
  accessToken: 'encrypted_access_token',
  refreshToken: 'encrypted_refresh_token',
  expiresAt: new Date(Date.now() + 7200 * 1000),
  externalAccountId: '500000001',
  lastSyncAt: null,
  createdAt: new Date('2024-01-01T00:00:00.000Z'),
  updatedAt: new Date('2024-01-01T00:00:00.000Z'),
  deletedAt: null,
};

// ── Helpers ─────────────────────────────────────────────────────────────────

function mockJsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(JSON.stringify(body)),
  } as unknown as Response;
}

function assertAllCentsAreIntegers(obj: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(obj)) {
    if (key.endsWith('Cents') && typeof value === 'number') {
      expect(Number.isInteger(value)).toBe(true);
    }
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      assertAllCentsAreIntegers(value as Record<string, unknown>);
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === 'object' && item !== null) {
          assertAllCentsAreIntegers(item as Record<string, unknown>);
        }
      }
    }
  }
}

// ── fetchOrders contract tests ──────────────────────────────────────────────

describe('ShopeeOrdersService — fetchOrders contract', () => {
  let ordersService: ShopeeOrdersService;
  let mockPrisma: jest.Mocked<any>;
  let mockAuthService: jest.Mocked<any>;
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    const mockTx = {
      order: {
        upsert: jest.fn().mockResolvedValue({ id: 'db_order_001' }),
      },
      orderItem: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };

    mockPrisma = {
      $transaction: jest.fn().mockImplementation(
        async (callback: (tx: typeof mockTx) => Promise<void>) => callback(mockTx),
      ),
    };

    mockAuthService = {
      getValidToken: jest.fn().mockResolvedValue('dummy-shopee-access-token'),
      getPartnerId: jest.fn().mockReturnValue(123456),
      generateSignature: jest.fn().mockReturnValue('dummy-signature'),
    };

    ordersService = new ShopeeOrdersService(
      mockPrisma as any,
      mockAuthService as any,
    );

    // Two calls per fetchOrders: first get_order_list, then get_order_detail.
    let callIndex = 0;
    fetchSpy = jest.spyOn(global, 'fetch').mockImplementation(() => {
      const responses = [
        mockJsonResponse(orderListFixture),   // call 0: get_order_list
        mockJsonResponse(orderDetailFixture), // call 1: get_order_detail
      ];
      return Promise.resolve(responses[callIndex++] ?? mockJsonResponse({ error: '', response: { order_list: [] } }));
    });
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it('fetchOrders output conforms to NormalizedOrder schema', async () => {
    const orders = await ordersService.fetchOrders(mockConnection as any);

    expect(orders.length).toBeGreaterThan(0);

    for (const order of orders) {
      const result = NormalizedOrderSchema.safeParse(order);
      expect(result.success).toBe(true);
      if (!result.success) {
        throw new Error(`Schema validation failed: ${result.error.message}`);
      }
    }
  });

  it('all monetary values in returned orders are integers (ADR-006)', async () => {
    const orders = await ordersService.fetchOrders(mockConnection as any);

    for (const order of orders) {
      expect(Number.isInteger(order.totalAmountCents)).toBe(true);
      expect(Number.isInteger(order.shippingCostCents)).toBe(true);
      for (const item of order.items) {
        expect(Number.isInteger(item.unitPriceCents)).toBe(true);
        expect(Number.isInteger(item.feeCents)).toBe(true);
      }
    }
  });

  it('all returned orders carry marketplace = SHOPEE', async () => {
    const orders = await ordersService.fetchOrders(mockConnection as any);

    for (const order of orders) {
      expect(order.marketplace).toBe('SHOPEE');
    }
  });

  it('all returned orders carry the correct tenantId', async () => {
    const orders = await ordersService.fetchOrders(mockConnection as any);

    for (const order of orders) {
      expect(order.tenantId).toBe(MOCK_TENANT_ID);
    }
  });

  it('maps known Shopee statuses to valid OrderStatus enum values', async () => {
    const orders = await ordersService.fetchOrders(mockConnection as any);

    const validStatuses = ['PENDING', 'PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED'];
    for (const order of orders) {
      expect(validStatuses).toContain(order.status);
    }
  });

  it('feeCents is always 0 on items — Shopee does not surface per-item fees (ADR-005)', async () => {
    const orders = await ordersService.fetchOrders(mockConnection as any);

    for (const order of orders) {
      for (const item of order.items) {
        // ADR-005: never fabricate — feeCents must be 0 since Shopee order detail
        // does not provide per-item commission breakdown.
        expect(item.feeCents).toBe(0);
        expect(Number.isInteger(item.feeCents)).toBe(true);
      }
    }
  });

  it('null actual_shipping_fee defaults to 0 cents', async () => {
    const orders = await ordersService.fetchOrders(mockConnection as any);

    // Order 240315ABCD0004 has actual_shipping_fee: null in the fixture.
    const unpaidOrder = orders.find((o) => o.externalId === '240315ABCD0004');
    expect(unpaidOrder).toBeDefined();
    expect(unpaidOrder!.shippingCostCents).toBe(0);
    expect(Number.isInteger(unpaidOrder!.shippingCostCents)).toBe(true);
  });

  it('createdAt is a Date instance derived from Shopee Unix timestamp', async () => {
    const orders = await ordersService.fetchOrders(mockConnection as any);

    for (const order of orders) {
      expect(order.createdAt).toBeInstanceOf(Date);
      expect(isNaN(order.createdAt.getTime())).toBe(false);
    }
  });

  it('Shopee amounts are already in smallest currency unit — no multiplication applied', async () => {
    // Fixture order 240315ABCD0001: total_amount=29990 centavos, shipping=1500 centavos
    const orders = await ordersService.fetchOrders(mockConnection as any);

    const order1 = orders.find((o) => o.externalId === '240315ABCD0001');
    expect(order1?.totalAmountCents).toBe(29990);
    expect(order1?.shippingCostCents).toBe(1500);
  });

  it('does not call the real marketplace API — fetch is intercepted', () => {
    expect(fetchSpy).toBeDefined();
  });
});

// ── fetchFinancials contract tests ──────────────────────────────────────────

describe('ShopeeFinancialsService — fetchFinancials contract', () => {
  let financialsService: ShopeeFinancialsService;
  let mockPrisma: jest.Mocked<any>;
  let mockAuthService: jest.Mocked<any>;
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    const mockTx = {
      payment: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'db_payment_001' }),
        update: jest.fn().mockResolvedValue({ id: 'db_payment_001' }),
      },
      fee: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        createMany: jest.fn().mockResolvedValue({ count: 4 }),
      },
    };

    mockPrisma = {
      $transaction: jest.fn().mockImplementation(
        async (callback: (tx: typeof mockTx) => Promise<void>) => callback(mockTx),
      ),
      order: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'db_order_002', externalId: '240315ABCD0002' },
        ]),
      },
    };

    mockAuthService = {
      getValidToken: jest.fn().mockResolvedValue('dummy-shopee-access-token'),
      getPartnerId: jest.fn().mockReturnValue(123456),
      generateSignature: jest.fn().mockReturnValue('dummy-signature'),
    };

    financialsService = new ShopeeFinancialsService(
      mockPrisma as any,
      mockAuthService as any,
    );

    // Three calls: get_order_list (COMPLETED), then get_escrow_detail per order.
    let callIndex = 0;
    fetchSpy = jest.spyOn(global, 'fetch').mockImplementation(() => {
      const completedListFixture = {
        error: '',
        message: '',
        response: {
          more: false,
          next_cursor: '',
          order_list: [{ order_sn: '240315ABCD0002' }],
        },
      };
      const responses = [
        mockJsonResponse(completedListFixture), // call 0: get_order_list (COMPLETED)
        mockJsonResponse(escrowDetailFixture),  // call 1: get_escrow_detail for 240315ABCD0002
      ];
      return Promise.resolve(responses[callIndex++] ?? mockJsonResponse({ error: '', response: {} }));
    });
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it('fetchFinancials output conforms to NormalizedFinancials schema', async () => {
    const financials = await financialsService.fetchFinancials(mockConnection as any);

    const result = NormalizedFinancialsSchema.safeParse(financials);
    expect(result.success).toBe(true);
    if (!result.success) {
      throw new Error(`Schema validation failed: ${result.error.message}`);
    }
  });

  it('all payment amountCents values are integers (ADR-006)', async () => {
    const financials = await financialsService.fetchFinancials(mockConnection as any);

    for (const payment of financials.payments) {
      expect(Number.isInteger(payment.amountCents)).toBe(true);
    }
  });

  it('all fee amountCents values are non-negative integers (ADR-006)', async () => {
    const financials = await financialsService.fetchFinancials(mockConnection as any);

    for (const fee of financials.fees) {
      expect(Number.isInteger(fee.amountCents)).toBe(true);
      expect(fee.amountCents).toBeGreaterThanOrEqual(0);
    }
  });

  it('all fee types are valid enum values', async () => {
    const financials = await financialsService.fetchFinancials(mockConnection as any);

    const validFeeTypes = ['COMMISSION', 'SHIPPING', 'OTHER'];
    for (const fee of financials.fees) {
      expect(validFeeTypes).toContain(fee.type);
    }
  });

  it('all payment statuses are valid PaymentStatus enum values', async () => {
    const financials = await financialsService.fetchFinancials(mockConnection as any);

    const validStatuses = ['PENDING', 'APPROVED', 'REJECTED', 'REFUNDED'];
    for (const payment of financials.payments) {
      expect(validStatuses).toContain(payment.status);
    }
  });

  it('paidAt is null on all Shopee payments — timestamp not available in escrow_detail (ADR-005)', async () => {
    const financials = await financialsService.fetchFinancials(mockConnection as any);

    // ADR-005: Shopee escrow_detail does not expose an explicit settlement timestamp.
    // We must return null rather than fabricating a date.
    for (const payment of financials.payments) {
      expect(payment.paidAt).toBeNull();
    }
  });

  it('escrow_amount is returned as integer centavos without floating-point error', async () => {
    // Fixture escrow_amount = 13200 centavos for order 240315ABCD0002
    const financials = await financialsService.fetchFinancials(mockConnection as any);

    const payment = financials.payments.find((p) => p.externalId === '240315ABCD0002');
    expect(payment).toBeDefined();
    expect(payment!.amountCents).toBe(13200);
    expect(Number.isInteger(payment!.amountCents)).toBe(true);
  });

  it('commission_fee, service_fee are mapped to FeeType.COMMISSION', async () => {
    const financials = await financialsService.fetchFinancials(mockConnection as any);

    const commissionFees = financials.fees.filter((f) => f.type === 'COMMISSION');
    expect(commissionFees.length).toBeGreaterThanOrEqual(2); // commission_fee + service_fee
  });

  it('actual_shipping_fee is mapped to FeeType.SHIPPING', async () => {
    const financials = await financialsService.fetchFinancials(mockConnection as any);

    const shippingFees = financials.fees.filter((f) => f.type === 'SHIPPING');
    expect(shippingFees.length).toBeGreaterThanOrEqual(1);
  });

  it('transaction_fee is mapped to FeeType.OTHER', async () => {
    const financials = await financialsService.fetchFinancials(mockConnection as any);

    const otherFees = financials.fees.filter((f) => f.type === 'OTHER');
    expect(otherFees.length).toBeGreaterThanOrEqual(1);

    const txFee = otherFees.find((f) => f.description === 'Shopee transaction fee');
    expect(txFee).toBeDefined();
    expect(txFee!.amountCents).toBe(160);
  });

  it('all fee amounts extracted from escrow are absolute (non-negative) integers', async () => {
    const financials = await financialsService.fetchFinancials(mockConnection as any);

    for (const fee of financials.fees) {
      expect(fee.amountCents).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(fee.amountCents)).toBe(true);
    }
  });

  it('does not call the real marketplace API — fetch is intercepted', () => {
    expect(fetchSpy).toBeDefined();
  });
});

// ── handleWebhook contract tests ────────────────────────────────────────────

describe('ShopeeWebhookService — handleWebhook contract', () => {
  let webhookService: ShopeeWebhookService;
  let mockConfig: jest.Mocked<any>;
  let mockRedis: jest.Mocked<any>;
  let mockQueue: jest.Mocked<any>;

  beforeEach(() => {
    mockConfig = {
      get: jest.fn().mockReturnValue(MOCK_WEBHOOK_SECRET),
    };

    mockRedis = {
      exists: jest.fn().mockResolvedValue(false),
      setWithTTL: jest.fn().mockResolvedValue(undefined),
    };

    mockQueue = {
      enqueueSync: jest.fn().mockResolvedValue(undefined),
    };

    webhookService = new ShopeeWebhookService(
      mockConfig as any,
      mockRedis as any,
      mockQueue as any,
    );
  });

  it('accepts a payload with a valid HMAC-SHA256 signature', async () => {
    const validSignature = createHmac('sha256', MOCK_WEBHOOK_SECRET)
      .update(JSON.stringify(webhookFixture))
      .digest('hex');

    await expect(
      webhookService.handleWebhook(webhookFixture, validSignature),
    ).resolves.toBeUndefined();
  });

  it('enqueues a sync job with the correct shop_id and marketplace SHOPEE', async () => {
    const validSignature = createHmac('sha256', MOCK_WEBHOOK_SECRET)
      .update(JSON.stringify(webhookFixture))
      .digest('hex');

    await webhookService.handleWebhook(webhookFixture, validSignature);

    expect(mockQueue.enqueueSync).toHaveBeenCalledTimes(1);
    expect(mockQueue.enqueueSync).toHaveBeenCalledWith(
      String(webhookFixture.shop_id),
      'SHOPEE',
    );
  });

  it('marks the event as seen in Redis to enable idempotency deduplication', async () => {
    const validSignature = createHmac('sha256', MOCK_WEBHOOK_SECRET)
      .update(JSON.stringify(webhookFixture))
      .digest('hex');

    await webhookService.handleWebhook(webhookFixture, validSignature);

    const orderSn = webhookFixture.data?.ordersn ?? '';
    const eventId = `${webhookFixture.shop_id}:${webhookFixture.code}:${webhookFixture.timestamp}:${orderSn}`;
    expect(mockRedis.setWithTTL).toHaveBeenCalledWith(
      `webhook_dedup:shopee:${eventId}`,
      '1',
      86400,
    );
  });

  it('rejects a payload with an invalid signature — throws with signature mismatch message', async () => {
    await expect(
      webhookService.handleWebhook(webhookFixture, 'invalid-signature'),
    ).rejects.toThrow('signature mismatch');
  });

  it('does not enqueue a sync job when the signature is invalid', async () => {
    await expect(
      webhookService.handleWebhook(webhookFixture, 'invalid-signature'),
    ).rejects.toThrow();

    expect(mockQueue.enqueueSync).not.toHaveBeenCalled();
  });

  it('silently skips duplicate webhook events — enqueueSync is not called a second time', async () => {
    mockRedis.exists.mockResolvedValue(true); // simulate already-processed event

    const validSignature = createHmac('sha256', MOCK_WEBHOOK_SECRET)
      .update(JSON.stringify(webhookFixture))
      .digest('hex');

    await expect(
      webhookService.handleWebhook(webhookFixture, validSignature),
    ).resolves.toBeUndefined();

    expect(mockQueue.enqueueSync).not.toHaveBeenCalled();
  });

  it('rejects a non-object payload — never silently accepts invalid shape', async () => {
    const rawString = 'not-a-json-object';
    const sig = createHmac('sha256', MOCK_WEBHOOK_SECRET)
      .update(JSON.stringify(rawString))
      .digest('hex');

    await expect(
      webhookService.handleWebhook(rawString, sig),
    ).rejects.toThrow('payload must be a non-null object');
  });

  it('rejects a payload missing the required "code" field', async () => {
    const badPayload = { timestamp: 1710503400, shop_id: 500000001, data: {} };
    const sig = createHmac('sha256', MOCK_WEBHOOK_SECRET)
      .update(JSON.stringify(badPayload))
      .digest('hex');

    await expect(
      webhookService.handleWebhook(badPayload, sig),
    ).rejects.toThrow('"code"');
  });

  it('rejects a payload missing the required "timestamp" field', async () => {
    const badPayload = { code: 3, shop_id: 500000001, data: {} };
    const sig = createHmac('sha256', MOCK_WEBHOOK_SECRET)
      .update(JSON.stringify(badPayload))
      .digest('hex');

    await expect(
      webhookService.handleWebhook(badPayload, sig),
    ).rejects.toThrow('"timestamp"');
  });

  it('rejects a payload missing the required "shop_id" field', async () => {
    const badPayload = { code: 3, timestamp: 1710503400, data: {} };
    const sig = createHmac('sha256', MOCK_WEBHOOK_SECRET)
      .update(JSON.stringify(badPayload))
      .digest('hex');

    await expect(
      webhookService.handleWebhook(badPayload, sig),
    ).rejects.toThrow('"shop_id"');
  });
});
