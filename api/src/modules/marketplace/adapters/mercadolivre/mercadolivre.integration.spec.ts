/**
 * Mercado Livre adapter integration tests.
 *
 * Covers: orders normalization, financials normalization, webhook error handling,
 * and HTTP error paths across all adapter services.
 *
 * ADR-009: test files co-located with code, no real API calls ever made.
 * ADR-006: all monetary assertions verify integer centavos, not floats.
 */

import { createHmac } from 'crypto';
import { MarketplaceType, OrderStatus, PaymentStatus, FeeType } from '@prisma/client';

import { MercadoLivreOrdersService } from './mercadolivre.orders.service';
import { MercadoLivreFinancialsService } from './mercadolivre.financials.service';
import { MercadoLivreWebhookService } from './mercadolivre.webhook.service';

// ── Shared test doubles ────────────────────────────────────────────────────────

const TEST_TENANT_ID = 'tenant-1';
const TEST_WEBHOOK_SECRET = 'test-webhook-secret';

/** A MarketplaceConnection shape that satisfies all adapter method signatures. */
const mockConnection = {
  id: 'conn-1',
  tenantId: TEST_TENANT_ID,
  marketplace: MarketplaceType.MERCADO_LIVRE,
  accessToken: 'encrypted-access',
  refreshToken: 'encrypted-refresh',
  expiresAt: new Date(Date.now() + 3_600_000),
  lastSyncAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
};

// ── Helpers ────────────────────────────────────────────────────────────────────

function makeResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeTextResponse(text: string, status: number): Response {
  return new Response(text, { status });
}

function validSignature(payload: unknown): string {
  return createHmac('sha256', TEST_WEBHOOK_SECRET)
    .update(JSON.stringify(payload))
    .digest('hex');
}

// ── Inline fixture data ────────────────────────────────────────────────────────

const ML_ORDER_FIXTURE = {
  id: 1234567890,
  status: 'paid',
  date_created: '2024-03-15T10:30:00.000-03:00',
  total_amount: 299.99,
  shipping: { cost: 19.9 },
  order_items: [
    {
      item: { id: 'MLB-987654', title: 'Fone de Ouvido Bluetooth' },
      quantity: 2,
      unit_price: 140.0,
      sale_fee: 14.0,
    },
  ],
};

const MP_PAYMENT_FIXTURE = {
  id: 9876543210,
  status: 'approved',
  transaction_amount: 299.99,
  date_approved: '2024-03-15T11:00:00.000-03:00',
  order: { id: 1234567890 },
};

const ML_BILLING_INFO_FIXTURE = {
  sale_fees: [
    { type: 'mp_fee', amount: -17.99, description: 'Mercado Pago fee' },
    { type: 'shipping', amount: -19.9, description: 'Frete' },
  ],
  items: [],
};

const ML_ORDERS_PAGE_RESPONSE = {
  results: [ML_ORDER_FIXTURE],
  paging: { total: 1, limit: 50, offset: 0 },
};

const MP_PAYMENTS_PAGE_RESPONSE = {
  results: [MP_PAYMENT_FIXTURE],
  paging: { total: 1, limit: 50, offset: 0 },
};

// ── Group 1: Orders normalization ─────────────────────────────────────────────

describe('MercadoLivreOrdersService — normalization', () => {
  let service: MercadoLivreOrdersService;
  let mockAuthService: { getValidToken: jest.Mock };
  let mockPrisma: {
    $transaction: jest.Mock;
    order: { upsert: jest.Mock; findMany: jest.Mock };
    orderItem: { deleteMany: jest.Mock; createMany: jest.Mock };
  };

  beforeEach(() => {
    mockAuthService = { getValidToken: jest.fn().mockResolvedValue('test-token') };

    const mockTx = {
      order: {
        upsert: jest.fn().mockResolvedValue({ id: 'internal-order-id-1' }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      orderItem: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };

    mockPrisma = {
      $transaction: jest.fn().mockImplementation((cb: (tx: typeof mockTx) => unknown) => cb(mockTx)),
      order: mockTx.order,
      orderItem: mockTx.orderItem,
    };

    service = new MercadoLivreOrdersService(
      mockPrisma as any,
      mockAuthService as any,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('normalizes ML order correctly with all fields', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(makeResponse(ML_ORDERS_PAGE_RESPONSE));

    const orders = await service.fetchOrders(mockConnection as any);

    expect(orders).toHaveLength(1);
    const order = orders[0];

    expect(order.externalId).toBe('1234567890');
    expect(order.marketplace).toBe(MarketplaceType.MERCADO_LIVRE);
    expect(order.tenantId).toBe(TEST_TENANT_ID);
    expect(order.status).toBe(OrderStatus.PAID);

    // ADR-006: monetary values must be integers in centavos
    expect(Number.isInteger(order.totalAmountCents)).toBe(true);
    expect(order.totalAmountCents).toBe(29999); // 299.99 * 100

    expect(Number.isInteger(order.shippingCostCents)).toBe(true);
    expect(order.shippingCostCents).toBe(1990); // 19.90 * 100

    expect(order.items).toHaveLength(1);
    const item = order.items[0];
    expect(item.externalId).toBe('MLB-987654');
    expect(item.title).toBe('Fone de Ouvido Bluetooth');
    expect(item.quantity).toBe(2);
    expect(Number.isInteger(item.unitPriceCents)).toBe(true);
    expect(item.unitPriceCents).toBe(14000); // 140.00 * 100
    expect(Number.isInteger(item.feeCents)).toBe(true);
    expect(item.feeCents).toBe(1400); // 14.00 * 100
  });

  it('maps all ML order statuses correctly', async () => {
    const statusMappings: Array<[string, OrderStatus]> = [
      ['paid', OrderStatus.PAID],
      ['shipped', OrderStatus.SHIPPED],
      ['delivered', OrderStatus.DELIVERED],
      ['cancelled', OrderStatus.CANCELLED],
      ['unknown_status', OrderStatus.PENDING],
    ];

    for (const [mlStatus, expectedStatus] of statusMappings) {
      const orderWithStatus = { ...ML_ORDER_FIXTURE, status: mlStatus };
      jest.spyOn(global, 'fetch').mockResolvedValueOnce(
        makeResponse({ results: [orderWithStatus], paging: { total: 1, limit: 50, offset: 0 } }),
      );

      const orders = await service.fetchOrders(mockConnection as any);

      expect(orders[0].status).toBe(expectedStatus);
    }
  });

  it('handles order with empty order_items array', async () => {
    const orderNoItems = { ...ML_ORDER_FIXTURE, order_items: [] };
    jest.spyOn(global, 'fetch').mockResolvedValue(
      makeResponse({ results: [orderNoItems], paging: { total: 1, limit: 50, offset: 0 } }),
    );

    const orders = await service.fetchOrders(mockConnection as any);

    expect(orders[0].items).toEqual([]);
  });

  it('handles order with null shipping cost', async () => {
    const orderNoShipping = { ...ML_ORDER_FIXTURE, shipping: { cost: null } };
    jest.spyOn(global, 'fetch').mockResolvedValue(
      makeResponse({ results: [orderNoShipping], paging: { total: 1, limit: 50, offset: 0 } }),
    );

    const orders = await service.fetchOrders(mockConnection as any);

    expect(orders[0].shippingCostCents).toBe(0);
  });

  it('handles order with missing shipping object entirely', async () => {
    const { shipping: _unused, ...orderNoShippingObj } = ML_ORDER_FIXTURE as any;
    jest.spyOn(global, 'fetch').mockResolvedValue(
      makeResponse({ results: [orderNoShippingObj], paging: { total: 1, limit: 50, offset: 0 } }),
    );

    const orders = await service.fetchOrders(mockConnection as any);

    expect(orders[0].shippingCostCents).toBe(0);
  });
});

// ── Group 2: Financials normalization ─────────────────────────────────────────

describe('MercadoLivreFinancialsService — normalization', () => {
  let service: MercadoLivreFinancialsService;
  let mockAuthService: { getValidToken: jest.Mock };
  let mockPrisma: {
    $transaction: jest.Mock;
    order: { findMany: jest.Mock };
    payment: { findFirst: jest.Mock; create: jest.Mock; update: jest.Mock };
    fee: { deleteMany: jest.Mock; createMany: jest.Mock };
  };

  beforeEach(() => {
    mockAuthService = { getValidToken: jest.fn().mockResolvedValue('test-token') };

    const mockTx = {
      payment: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'payment-id-1' }),
        update: jest.fn().mockResolvedValue({ id: 'payment-id-1' }),
      },
      fee: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
    };

    mockPrisma = {
      $transaction: jest.fn().mockImplementation((cb: (tx: typeof mockTx) => unknown) => cb(mockTx)),
      order: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'internal-order-id-1', externalId: '1234567890' },
        ]),
      },
      payment: mockTx.payment,
      fee: mockTx.fee,
    };

    service = new MercadoLivreFinancialsService(
      mockPrisma as any,
      mockAuthService as any,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('normalizes Mercado Pago payment correctly', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(makeResponse(MP_PAYMENTS_PAGE_RESPONSE)) // payments search
      .mockResolvedValueOnce(makeResponse(ML_BILLING_INFO_FIXTURE)); // billing_info

    const financials = await service.fetchFinancials(mockConnection as any);

    expect(financials.payments).toHaveLength(1);
    const payment = financials.payments[0];

    expect(payment.externalId).toBe('9876543210');
    expect(payment.orderId).toBe('1234567890');
    expect(payment.status).toBe(PaymentStatus.APPROVED);

    // ADR-006: amount must be integer centavos
    expect(Number.isInteger(payment.amountCents)).toBe(true);
    expect(payment.amountCents).toBe(29999); // 299.99 * 100

    // paidAt must be parsed from date_approved
    expect(payment.paidAt).toBeInstanceOf(Date);
    expect(payment.paidAt!.toISOString()).toContain('2024-03-15');
  });

  it('maps all MP payment statuses correctly', async () => {
    const statusMappings: Array<[string, PaymentStatus]> = [
      ['approved', PaymentStatus.APPROVED],
      ['pending', PaymentStatus.PENDING],
      ['in_process', PaymentStatus.PENDING],
      ['rejected', PaymentStatus.REJECTED],
      ['refunded', PaymentStatus.REFUNDED],
      ['unknown_status', PaymentStatus.PENDING],
    ];

    for (const [mpStatus, expectedStatus] of statusMappings) {
      const paymentWithStatus = { ...MP_PAYMENT_FIXTURE, status: mpStatus };
      jest
        .spyOn(global, 'fetch')
        .mockResolvedValueOnce(makeResponse({ results: [paymentWithStatus], paging: { total: 1, limit: 50, offset: 0 } }))
        .mockResolvedValueOnce(makeResponse(ML_BILLING_INFO_FIXTURE));

      const financials = await service.fetchFinancials(mockConnection as any);

      expect(financials.payments[0].status).toBe(expectedStatus);
    }
  });

  it('maps fee types correctly', async () => {
    const billingInfoMultiType = {
      sale_fees: [
        { type: 'mp_fee', amount: -10.0, description: 'MP fee' },
        { type: 'sale_fee', amount: -5.0, description: 'Sale fee' },
        { type: 'shipping', amount: -8.0, description: 'Shipping' },
        { type: 'advertisement', amount: -3.0, description: 'Ad fee' },
      ],
      items: [],
    };

    jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(makeResponse(MP_PAYMENTS_PAGE_RESPONSE))
      .mockResolvedValueOnce(makeResponse(billingInfoMultiType));

    const financials = await service.fetchFinancials(mockConnection as any);

    const feeTypes = financials.fees.map((f) => f.type);
    expect(feeTypes).toContain(FeeType.COMMISSION); // mp_fee
    expect(feeTypes).toContain(FeeType.COMMISSION); // sale_fee
    expect(feeTypes).toContain(FeeType.SHIPPING);   // shipping
    expect(feeTypes).toContain(FeeType.OTHER);      // advertisement
  });

  it('fee amountCents is absolute value (no negatives)', async () => {
    // ML returns negative fee amounts — verify they are stored as positive integers
    const billingInfoNegativeFees = {
      sale_fees: [
        { type: 'mp_fee', amount: -17.99, description: 'Comissão ML' },
        { type: 'shipping', amount: -19.9, description: 'Frete' },
      ],
      items: [],
    };

    jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(makeResponse(MP_PAYMENTS_PAGE_RESPONSE))
      .mockResolvedValueOnce(makeResponse(billingInfoNegativeFees));

    const financials = await service.fetchFinancials(mockConnection as any);

    for (const fee of financials.fees) {
      // ADR-006: stored as absolute integers in centavos
      expect(fee.amountCents).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(fee.amountCents)).toBe(true);
    }

    const commissionFee = financials.fees.find((f) => f.type === FeeType.COMMISSION);
    expect(commissionFee?.amountCents).toBe(1799); // abs(-17.99) * 100

    const shippingFee = financials.fees.find((f) => f.type === FeeType.SHIPPING);
    expect(shippingFee?.amountCents).toBe(1990); // abs(-19.90) * 100
  });

  it('skips fees when billing_info returns 404', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(makeResponse(MP_PAYMENTS_PAGE_RESPONSE))
      .mockResolvedValueOnce(makeTextResponse('Not Found', 404)); // billing_info 404

    // Must not throw — non-ok billing_info is handled gracefully (ADR-005: no fabrication)
    const financials = await service.fetchFinancials(mockConnection as any);

    expect(financials.payments).toHaveLength(1);
    expect(financials.fees).toHaveLength(0);
  });
});

// ── Group 3: Webhook error handling ───────────────────────────────────────────

describe('MercadoLivreWebhookService — webhook handling', () => {
  let service: MercadoLivreWebhookService;
  let mockConfig: { get: jest.Mock };
  let mockRedis: { exists: jest.Mock; setWithTTL: jest.Mock };
  let mockQueue: { enqueueSync: jest.Mock };

  const VALID_PAYLOAD = {
    id: 123456,
    topic: 'orders_v2',
    resource: '/orders/1234567890',
    user_id: 999888,
    application_id: 111222,
    sent: '2024-03-15T10:30:00.000Z',
    attempts: 1,
    received: '2024-03-15T10:30:01.000Z',
  };

  beforeEach(() => {
    mockConfig = {
      get: jest.fn().mockImplementation((key: string) => {
        const secrets: Record<string, string> = {
          ML_WEBHOOK_SECRET: TEST_WEBHOOK_SECRET,
          ML_APP_ID: 'test-app-id',
          ML_CLIENT_SECRET: 'test-client-secret',
        };
        return secrets[key];
      }),
    };

    mockRedis = {
      exists: jest.fn().mockResolvedValue(false),
      setWithTTL: jest.fn().mockResolvedValue(undefined),
    };

    mockQueue = {
      enqueueSync: jest.fn().mockResolvedValue(undefined),
    };

    service = new MercadoLivreWebhookService(
      mockConfig as any,
      mockRedis as any,
      mockQueue as any,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('rejects webhook with invalid HMAC signature', async () => {
    const badSignature = 'deadbeef'.repeat(8); // wrong digest

    await expect(
      service.handleWebhook(VALID_PAYLOAD, badSignature),
    ).rejects.toThrow('signature mismatch');
  });

  it('deduplicates webhook by event ID — enqueueSync not called for duplicate', async () => {
    mockRedis.exists.mockResolvedValue(true); // event already processed

    const sig = validSignature(VALID_PAYLOAD);

    // Must not throw — idempotent
    await expect(service.handleWebhook(VALID_PAYLOAD, sig)).resolves.toBeUndefined();

    expect(mockQueue.enqueueSync).not.toHaveBeenCalled();
  });

  it('rejects webhook with malformed payload — missing id field', async () => {
    const { id: _unused, ...payloadWithoutId } = VALID_PAYLOAD as any;
    const sig = validSignature(payloadWithoutId);

    await expect(
      service.handleWebhook(payloadWithoutId, sig),
    ).rejects.toThrow(/"id"/);
  });

  it('rejects webhook with malformed payload — missing topic field', async () => {
    const { topic: _unused, ...payloadWithoutTopic } = VALID_PAYLOAD as any;
    const sig = validSignature(payloadWithoutTopic);

    await expect(
      service.handleWebhook(payloadWithoutTopic, sig),
    ).rejects.toThrow(/"topic"/);
  });

  it('rejects webhook with malformed payload — missing user_id field', async () => {
    const { user_id: _unused, ...payloadWithoutUserId } = VALID_PAYLOAD as any;
    const sig = validSignature(payloadWithoutUserId);

    await expect(
      service.handleWebhook(payloadWithoutUserId, sig),
    ).rejects.toThrow(/"user_id"/);
  });

  it('enqueues sync job for valid webhook with new event ID', async () => {
    mockRedis.exists.mockResolvedValue(false);
    const sig = validSignature(VALID_PAYLOAD);

    await service.handleWebhook(VALID_PAYLOAD, sig);

    // Must mark the event as seen in Redis with the dedup TTL
    expect(mockRedis.setWithTTL).toHaveBeenCalledWith(
      `webhook_dedup:ml:${VALID_PAYLOAD.id}`,
      '1',
      86400, // WEBHOOK_DEDUP_TTL_SECONDS
    );

    // Must enqueue the sync job scoped to the seller's user_id
    expect(mockQueue.enqueueSync).toHaveBeenCalledWith(
      String(VALID_PAYLOAD.user_id),
      'MERCADO_LIVRE',
    );
  });
});

// ── Group 4: HTTP error handling ──────────────────────────────────────────────

describe('MercadoLivreOrdersService — HTTP error handling', () => {
  let service: MercadoLivreOrdersService;
  let mockAuthService: { getValidToken: jest.Mock };
  let mockPrisma: { $transaction: jest.Mock };

  beforeEach(() => {
    mockAuthService = { getValidToken: jest.fn().mockResolvedValue('test-token') };
    mockPrisma = { $transaction: jest.fn() };

    service = new MercadoLivreOrdersService(
      mockPrisma as any,
      mockAuthService as any,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('fetchOrders throws on HTTP 500 from ML', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(makeTextResponse('Internal Server Error', 500));

    await expect(service.fetchOrders(mockConnection as any)).rejects.toThrow(
      'HTTP 500',
    );
  });

  it('fetchOrders throws on HTTP 429 (rate limit) from ML', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(makeTextResponse('Too Many Requests', 429));

    await expect(service.fetchOrders(mockConnection as any)).rejects.toThrow(
      'HTTP 429',
    );
  });
});

describe('MercadoLivreFinancialsService — HTTP error handling', () => {
  let service: MercadoLivreFinancialsService;
  let mockAuthService: { getValidToken: jest.Mock };
  let mockPrisma: {
    $transaction: jest.Mock;
    order: { findMany: jest.Mock };
    payment: { findFirst: jest.Mock; create: jest.Mock; update: jest.Mock };
    fee: { deleteMany: jest.Mock; createMany: jest.Mock };
  };

  beforeEach(() => {
    mockAuthService = { getValidToken: jest.fn().mockResolvedValue('test-token') };

    const mockTx = {
      payment: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'payment-id-1' }),
        update: jest.fn().mockResolvedValue({ id: 'payment-id-1' }),
      },
      fee: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };

    mockPrisma = {
      $transaction: jest.fn().mockImplementation((cb: (tx: typeof mockTx) => unknown) => cb(mockTx)),
      order: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'internal-order-id-1', externalId: '1234567890' },
        ]),
      },
      payment: mockTx.payment,
      fee: mockTx.fee,
    };

    service = new MercadoLivreFinancialsService(
      mockPrisma as any,
      mockAuthService as any,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('fetchFinancials throws on HTTP 500 from Mercado Pago', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(makeTextResponse('Internal Server Error', 500));

    await expect(service.fetchFinancials(mockConnection as any)).rejects.toThrow(
      'HTTP 500',
    );
  });

  it('fetchFinancials continues when billing_info returns 403', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(makeResponse(MP_PAYMENTS_PAGE_RESPONSE)) // payments ok
      .mockResolvedValueOnce(makeTextResponse('Forbidden', 403)); // billing_info forbidden

    // Should NOT throw — 403 on billing_info is a non-transient error that must
    // be silently skipped, returning payments without fees (ADR-005, ADR-012).
    const financials = await service.fetchFinancials(mockConnection as any);

    expect(financials.payments).toHaveLength(1);
    expect(financials.fees).toHaveLength(0);
  });
});
