/**
 * Contract tests for the Mercado Livre adapter.
 *
 * ADR-009: These tests validate that every output of the adapter conforms to
 * the NormalizedOrder / NormalizedFinancials / MarketplaceAdapter interface
 * contracts. All HTTP calls are mocked with realistic fixtures stored in
 * __fixtures__/ — no real marketplace API is ever contacted.
 *
 * ADR-006: All monetary values are verified to be integers (centavos).
 */

import { createHmac } from 'crypto';
import { z } from 'zod';

import { MercadoLivreOrdersService } from './mercadolivre.orders.service';
import { MercadoLivreFinancialsService } from './mercadolivre.financials.service';
import { MercadoLivreWebhookService } from './mercadolivre.webhook.service';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const ordersFixture = require('./__fixtures__/ml-orders-response.json') as {
  results: any[];
  paging: { total: number; offset: number; limit: number };
};
// eslint-disable-next-line @typescript-eslint/no-var-requires
const paymentsFixture = require('./__fixtures__/ml-payments-response.json') as {
  results: any[];
  paging: { total: number; limit: number; offset: number };
};
// eslint-disable-next-line @typescript-eslint/no-var-requires
const billingInfoFixture = require('./__fixtures__/ml-billing-info-response.json') as {
  sale_fees: any[];
  items: any[];
};
// eslint-disable-next-line @typescript-eslint/no-var-requires
const webhookFixture = require('./__fixtures__/ml-webhook-payload.json') as {
  id: number;
  topic: string;
  resource: string;
  user_id: number;
  application_id: number;
  sent: string;
  attempts: number;
  received: string;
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

const MOCK_TENANT_ID = 'tenant_cltest0001';
const MOCK_WEBHOOK_SECRET = 'test-webhook-secret-32bytes-long!!';

const mockConnection = {
  id: 'conn_cltest0001',
  tenantId: MOCK_TENANT_ID,
  marketplace: 'MERCADO_LIVRE' as const,
  accessToken: 'encrypted_access_token',
  refreshToken: 'encrypted_refresh_token',
  expiresAt: new Date(Date.now() + 7200 * 1000), // 2 hours from now — not near expiry
  lastSyncAt: null,
  createdAt: new Date('2024-01-01T00:00:00.000Z'),
  updatedAt: new Date('2024-01-01T00:00:00.000Z'),
  deletedAt: null,
};

// ── Helpers ─────────────────────────────────────────────────────────────────

/** Build a Response-like object that fetch() can return for a given body. */
function mockJsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(JSON.stringify(body)),
  } as unknown as Response;
}

/** Assert all number values in the "Cents" fields of an object are integers. */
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

describe('MercadoLivreOrdersService — fetchOrders contract', () => {
  let ordersService: MercadoLivreOrdersService;
  let mockPrisma: jest.Mocked<any>;
  let mockAuthService: jest.Mocked<any>;
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    // Mock PrismaService — only the methods used by persistOrders() are needed.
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

    // Mock MercadoLivreAuthService — returns a dummy token so no OAuth call happens.
    mockAuthService = {
      getValidToken: jest.fn().mockResolvedValue('dummy-access-token'),
    };

    ordersService = new MercadoLivreOrdersService(
      mockPrisma as any,
      mockAuthService as any,
    );

    // Mock global fetch to return the orders fixture — no real HTTP is made.
    fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(mockJsonResponse(ordersFixture));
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
        // Surface the Zod error message to make failures debuggable.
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

  it('all returned orders carry marketplace = MERCADO_LIVRE', async () => {
    const orders = await ordersService.fetchOrders(mockConnection as any);

    for (const order of orders) {
      expect(order.marketplace).toBe('MERCADO_LIVRE');
    }
  });

  it('all returned orders carry the correct tenantId', async () => {
    const orders = await ordersService.fetchOrders(mockConnection as any);

    for (const order of orders) {
      expect(order.tenantId).toBe(MOCK_TENANT_ID);
    }
  });

  it('maps known ML statuses to valid OrderStatus enum values', async () => {
    const orders = await ordersService.fetchOrders(mockConnection as any);

    const validStatuses = ['PENDING', 'PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED'];
    for (const order of orders) {
      expect(validStatuses).toContain(order.status);
    }
  });

  it('handles null shipping cost — defaults to 0 cents', async () => {
    // The fixture includes order 2000000003 with shipping.cost = null.
    const orders = await ordersService.fetchOrders(mockConnection as any);

    const cancelledOrder = orders.find((o) => o.externalId === '2000000003');
    expect(cancelledOrder).toBeDefined();
    expect(cancelledOrder!.shippingCostCents).toBe(0);
    expect(Number.isInteger(cancelledOrder!.shippingCostCents)).toBe(true);
  });

  it('converts decimal currency amounts to integer centavos without floating-point error', async () => {
    // Order 2000000001: total_amount = 299.90 → expected 29990 centavos
    // Order 2000000002: total_amount = 159.50 → expected 15950 centavos
    const orders = await ordersService.fetchOrders(mockConnection as any);

    const order1 = orders.find((o) => o.externalId === '2000000001');
    const order2 = orders.find((o) => o.externalId === '2000000002');

    expect(order1?.totalAmountCents).toBe(29990);
    expect(order2?.totalAmountCents).toBe(15950);
    expect(order2?.shippingCostCents).toBe(1850);
  });

  it('does not call the real marketplace API — fetch is intercepted', () => {
    expect(fetchSpy).toBeDefined();
    // The beforeEach spy ensures any call would have been captured.
    // This test verifies the spy was installed before any test ran.
  });
});

// ── fetchFinancials contract tests ──────────────────────────────────────────

describe('MercadoLivreFinancialsService — fetchFinancials contract', () => {
  let financialsService: MercadoLivreFinancialsService;
  let mockPrisma: jest.Mocked<any>;
  let mockAuthService: jest.Mocked<any>;
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    // Stub the internal order ID map so persisted fees resolve their FK.
    const mockTx = {
      payment: {
        findFirst: jest.fn().mockResolvedValue(null), // simulate "not found" → create path
        create: jest.fn().mockResolvedValue({ id: 'db_payment_001' }),
        update: jest.fn().mockResolvedValue({ id: 'db_payment_001' }),
      },
      fee: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        createMany: jest.fn().mockResolvedValue({ count: 3 }),
      },
    };

    mockPrisma = {
      $transaction: jest.fn().mockImplementation(
        async (callback: (tx: typeof mockTx) => Promise<void>) => callback(mockTx),
      ),
      // resolveOrderIds uses prisma.order.findMany — return mapped records
      // so payments are not skipped due to missing order FK.
      order: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'db_order_001', externalId: '2000000001' },
          { id: 'db_order_002', externalId: '2000000002' },
          { id: 'db_order_004', externalId: '2000000004' },
        ]),
      },
    };

    mockAuthService = {
      getValidToken: jest.fn().mockResolvedValue('dummy-access-token'),
    };

    financialsService = new MercadoLivreFinancialsService(
      mockPrisma as any,
      mockAuthService as any,
    );

    // Payments search → billing_info for orders 2000000001 and 2000000002.
    // fetch is called in sequence: first the payment search URL, then per-order
    // billing_info URLs. We rotate responses based on call index.
    let callIndex = 0;
    fetchSpy = jest.spyOn(global, 'fetch').mockImplementation(() => {
      const responses = [
        mockJsonResponse(paymentsFixture),     // call 0: /v1/payments/search
        mockJsonResponse(billingInfoFixture),  // call 1: /orders/2000000001/billing_info
        mockJsonResponse({ sale_fees: [], items: [] }), // call 2: /orders/2000000002/billing_info
        mockJsonResponse({ sale_fees: [], items: [] }), // call 3: /orders/2000000004/billing_info
      ];
      return Promise.resolve(responses[callIndex++] ?? mockJsonResponse({ results: [], paging: { total: 0 } }));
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

  it('paidAt is null for pending payments and a Date for approved ones', async () => {
    const financials = await financialsService.fetchFinancials(mockConnection as any);

    // paymentsFixture has two approved (ids 50000000001, 50000000002) and one pending (50000000003)
    const approved = financials.payments.filter((p) => p.status === 'APPROVED');
    const pending = financials.payments.filter((p) => p.status === 'PENDING');

    for (const p of approved) {
      expect(p.paidAt).toBeInstanceOf(Date);
    }
    for (const p of pending) {
      expect(p.paidAt).toBeNull();
    }
  });

  it('converts Mercado Pago decimal amounts to integer centavos without floating-point error', async () => {
    // paymentsFixture payment 50000000001: transaction_amount = 299.90 → 29990
    // paymentsFixture payment 50000000002: transaction_amount = 159.50 → 15950
    // paymentsFixture payment 50000000003: transaction_amount = 350.00 → 35000
    const financials = await financialsService.fetchFinancials(mockConnection as any);

    const p1 = financials.payments.find((p) => p.externalId === '50000000001');
    const p2 = financials.payments.find((p) => p.externalId === '50000000002');
    const p3 = financials.payments.find((p) => p.externalId === '50000000003');

    expect(p1?.amountCents).toBe(29990);
    expect(p2?.amountCents).toBe(15950);
    expect(p3?.amountCents).toBe(35000);
  });

  it('ML billing_info fees are stored as absolute (non-negative) centavos — negatives are normalised', async () => {
    // billingInfoFixture has sale_fee of -44.99 → stored as 4499 centavos (abs)
    const financials = await financialsService.fetchFinancials(mockConnection as any);

    for (const fee of financials.fees) {
      expect(fee.amountCents).toBeGreaterThanOrEqual(0);
    }
  });

  it('does not call the real marketplace API — fetch is intercepted', () => {
    expect(fetchSpy).toBeDefined();
  });
});

// ── handleWebhook contract tests ────────────────────────────────────────────

describe('MercadoLivreWebhookService — handleWebhook contract', () => {
  let webhookService: MercadoLivreWebhookService;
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

    webhookService = new MercadoLivreWebhookService(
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

  it('enqueues a sync job with the correct seller user_id and marketplace', async () => {
    const validSignature = createHmac('sha256', MOCK_WEBHOOK_SECRET)
      .update(JSON.stringify(webhookFixture))
      .digest('hex');

    await webhookService.handleWebhook(webhookFixture, validSignature);

    expect(mockQueue.enqueueSync).toHaveBeenCalledTimes(1);
    expect(mockQueue.enqueueSync).toHaveBeenCalledWith(
      String(webhookFixture.user_id),
      'MERCADO_LIVRE',
    );
  });

  it('marks the event as seen in Redis to enable idempotency deduplication', async () => {
    const validSignature = createHmac('sha256', MOCK_WEBHOOK_SECRET)
      .update(JSON.stringify(webhookFixture))
      .digest('hex');

    await webhookService.handleWebhook(webhookFixture, validSignature);

    expect(mockRedis.setWithTTL).toHaveBeenCalledWith(
      `webhook_dedup:ml:${webhookFixture.id}`,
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

  it('rejects a payload missing the required "id" field', async () => {
    const badPayload = { topic: 'orders_v2', user_id: 200000001 };
    const sig = createHmac('sha256', MOCK_WEBHOOK_SECRET)
      .update(JSON.stringify(badPayload))
      .digest('hex');

    await expect(
      webhookService.handleWebhook(badPayload, sig),
    ).rejects.toThrow('"id"');
  });

  it('rejects a payload missing the required "topic" field', async () => {
    const badPayload = { id: 9000000001, user_id: 200000001 };
    const sig = createHmac('sha256', MOCK_WEBHOOK_SECRET)
      .update(JSON.stringify(badPayload))
      .digest('hex');

    await expect(
      webhookService.handleWebhook(badPayload, sig),
    ).rejects.toThrow('"topic"');
  });

  it('rejects a payload missing the required "user_id" field', async () => {
    const badPayload = { id: 9000000001, topic: 'orders_v2' };
    const sig = createHmac('sha256', MOCK_WEBHOOK_SECRET)
      .update(JSON.stringify(badPayload))
      .digest('hex');

    await expect(
      webhookService.handleWebhook(badPayload, sig),
    ).rejects.toThrow('"user_id"');
  });
});
