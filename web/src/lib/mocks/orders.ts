import type { Order, OrdersResponse, OrdersKpisResponse, UseOrdersParams } from '@/hooks/useOrders';

// Reference date for relative computations
const today = new Date('2026-04-09');

// ---------------------------------------------------------------------------
// Mock data
// ---------------------------------------------------------------------------

export const MOCK_ORDERS: Order[] = [
  {
    id: 'ord-001',
    externalId: 'MLB-100001',
    marketplace: 'MERCADO_LIVRE',
    status: 'DELIVERED',
    totalAmountCents: 18990,
    shippingCostCents: 1200,
    createdAt: '2026-04-08T10:23:00Z',
    updatedAt: '2026-04-09T08:00:00Z',
    netMarginCents: 4200,
    netMarginPercent: 2211,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-001', title: 'Fone de Ouvido Bluetooth', quantity: 1, unitPriceCents: 18990 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-08T10:23:00Z' },
      { status: 'PAID', at: '2026-04-08T10:45:00Z' },
      { status: 'SHIPPED', at: '2026-04-08T15:00:00Z' },
      { status: 'DELIVERED', at: '2026-04-09T08:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 18990,
      marketplaceFeeCents: 2849,   // ~15%
      shippingCents: 1200,
      otherFeesCents: 200,
      productCostCents: 10541,
    },
  },
  {
    id: 'ord-002',
    externalId: 'SPE-200001',
    marketplace: 'SHOPEE',
    status: 'PAID',
    totalAmountCents: 7490,
    shippingCostCents: 0,
    createdAt: '2026-04-08T11:45:00Z',
    updatedAt: '2026-04-08T11:45:00Z',
    netMarginCents: 1890,
    netMarginPercent: 2524,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-002', title: 'Capa de Celular', quantity: 2, unitPriceCents: 3745 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-08T11:45:00Z' },
      { status: 'PAID', at: '2026-04-08T11:50:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 7490,
      marketplaceFeeCents: 1124,   // ~15%
      shippingCents: 0,
      otherFeesCents: 100,
      productCostCents: 4376,
    },
  },
  {
    id: 'ord-003',
    externalId: 'MLB-100002',
    marketplace: 'MERCADO_LIVRE',
    status: 'SHIPPED',
    totalAmountCents: 43200,
    shippingCostCents: 2500,
    createdAt: '2026-04-07T09:00:00Z',
    updatedAt: '2026-04-08T14:30:00Z',
    netMarginCents: 8100,
    netMarginPercent: 1875,
    reconciliationStatus: 'UNMATCHED_SALE',
    items: [{ id: 'item-003', title: 'Smartwatch Fitness', quantity: 1, unitPriceCents: 43200 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-07T09:00:00Z' },
      { status: 'PAID', at: '2026-04-07T09:30:00Z' },
      { status: 'SHIPPED', at: '2026-04-08T14:30:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 43200,
      marketplaceFeeCents: 6480,   // 15%
      shippingCents: 2500,
      otherFeesCents: 400,
      productCostCents: 25720,
    },
  },
  {
    id: 'ord-004',
    externalId: 'SPE-200002',
    marketplace: 'SHOPEE',
    status: 'CANCELLED',
    totalAmountCents: 5990,
    shippingCostCents: 800,
    createdAt: '2026-04-07T16:20:00Z',
    updatedAt: '2026-04-07T18:00:00Z',
    netMarginCents: null,
    netMarginPercent: null,
    reconciliationStatus: null,
    items: [{ id: 'item-004', title: 'Mouse Gamer', quantity: 1, unitPriceCents: 5990 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-07T16:20:00Z' },
      { status: 'CANCELLED', at: '2026-04-07T18:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 5990,
      marketplaceFeeCents: 899,
      shippingCents: 800,
      otherFeesCents: 0,
      productCostCents: null,
    },
  },
  {
    id: 'ord-005',
    externalId: 'MLB-100003',
    marketplace: 'MERCADO_LIVRE',
    status: 'DELIVERED',
    totalAmountCents: 12500,
    shippingCostCents: 0,
    createdAt: '2026-04-06T08:10:00Z',
    updatedAt: '2026-04-08T09:00:00Z',
    netMarginCents: -800,
    netMarginPercent: -640,
    reconciliationStatus: 'AMOUNT_MISMATCH',
    items: [{ id: 'item-005', title: 'Teclado Mecânico', quantity: 1, unitPriceCents: 12500 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-06T08:10:00Z' },
      { status: 'PAID', at: '2026-04-06T08:30:00Z' },
      { status: 'SHIPPED', at: '2026-04-06T14:00:00Z' },
      { status: 'DELIVERED', at: '2026-04-08T09:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 12500,
      marketplaceFeeCents: 1875,   // 15%
      shippingCents: 0,
      otherFeesCents: 225,
      productCostCents: 11200,
    },
  },
  {
    id: 'ord-006',
    externalId: 'SPE-200003',
    marketplace: 'SHOPEE',
    status: 'DELIVERED',
    totalAmountCents: 3290,
    shippingCostCents: 500,
    createdAt: '2026-04-06T13:00:00Z',
    updatedAt: '2026-04-07T10:00:00Z',
    netMarginCents: 750,
    netMarginPercent: 2280,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-006', title: 'Carregador USB-C', quantity: 1, unitPriceCents: 3290 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-06T13:00:00Z' },
      { status: 'PAID', at: '2026-04-06T13:15:00Z' },
      { status: 'SHIPPED', at: '2026-04-06T18:00:00Z' },
      { status: 'DELIVERED', at: '2026-04-07T10:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 3290,
      marketplaceFeeCents: 494,    // 15%
      shippingCents: 500,
      otherFeesCents: 50,
      productCostCents: 1496,
    },
  },
  {
    id: 'ord-007',
    externalId: 'MLB-100004',
    marketplace: 'MERCADO_LIVRE',
    status: 'PENDING',
    totalAmountCents: 89900,
    shippingCostCents: 0,
    createdAt: '2026-04-05T07:00:00Z',
    updatedAt: '2026-04-05T07:00:00Z',
    netMarginCents: null,
    netMarginPercent: null,
    reconciliationStatus: null,
    items: [{ id: 'item-007', title: 'Notebook Ultrafino', quantity: 1, unitPriceCents: 89900 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-05T07:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 89900,
      marketplaceFeeCents: 13485,  // 15%
      shippingCents: 0,
      otherFeesCents: 500,
      productCostCents: null,
    },
  },
  {
    id: 'ord-008',
    externalId: 'SPE-200004',
    marketplace: 'SHOPEE',
    status: 'RETURNED',
    totalAmountCents: 4590,
    shippingCostCents: 600,
    createdAt: '2026-04-05T15:30:00Z',
    updatedAt: '2026-04-09T11:00:00Z',
    netMarginCents: -1200,
    netMarginPercent: -2614,
    reconciliationStatus: 'AMOUNT_MISMATCH',
    items: [{ id: 'item-008', title: 'Suporte de Monitor', quantity: 1, unitPriceCents: 4590 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-05T15:30:00Z' },
      { status: 'PAID', at: '2026-04-05T15:45:00Z' },
      { status: 'SHIPPED', at: '2026-04-06T09:00:00Z' },
      { status: 'DELIVERED', at: '2026-04-07T14:00:00Z' },
      { status: 'RETURNED', at: '2026-04-09T11:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 4590,
      marketplaceFeeCents: 689,    // 15%
      shippingCents: 600,
      otherFeesCents: 100,
      productCostCents: null,
    },
  },
  {
    id: 'ord-009',
    externalId: 'MLB-100005',
    marketplace: 'MERCADO_LIVRE',
    status: 'PAID',
    totalAmountCents: 22100,
    shippingCostCents: 1500,
    createdAt: '2026-04-05T12:00:00Z',
    updatedAt: '2026-04-05T12:00:00Z',
    netMarginCents: 5200,
    netMarginPercent: 2353,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-009', title: 'Câmera Webcam HD', quantity: 1, unitPriceCents: 22100 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-05T12:00:00Z' },
      { status: 'PAID', at: '2026-04-05T12:10:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 22100,
      marketplaceFeeCents: 3315,   // 15%
      shippingCents: 1500,
      otherFeesCents: 300,
      productCostCents: 11785,
    },
  },
  {
    id: 'ord-010',
    externalId: 'SPE-200005',
    marketplace: 'SHOPEE',
    status: 'SHIPPED',
    totalAmountCents: 9800,
    shippingCostCents: 1000,
    createdAt: '2026-04-04T09:30:00Z',
    updatedAt: '2026-04-05T08:00:00Z',
    netMarginCents: 2100,
    netMarginPercent: 2143,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-010', title: 'Hub USB 7 portas', quantity: 1, unitPriceCents: 9800 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-04T09:30:00Z' },
      { status: 'PAID', at: '2026-04-04T09:45:00Z' },
      { status: 'SHIPPED', at: '2026-04-05T08:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 9800,
      marketplaceFeeCents: 1470,   // 15%
      shippingCents: 1000,
      otherFeesCents: 150,
      productCostCents: 5080,
    },
  },
  {
    id: 'ord-011',
    externalId: 'MLB-100006',
    marketplace: 'MERCADO_LIVRE',
    status: 'DELIVERED',
    totalAmountCents: 31500,
    shippingCostCents: 0,
    createdAt: '2026-04-04T11:00:00Z',
    updatedAt: '2026-04-06T09:00:00Z',
    netMarginCents: 7200,
    netMarginPercent: 2286,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-011', title: 'SSD 1TB NVMe', quantity: 1, unitPriceCents: 31500 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-04T11:00:00Z' },
      { status: 'PAID', at: '2026-04-04T11:15:00Z' },
      { status: 'SHIPPED', at: '2026-04-05T09:00:00Z' },
      { status: 'DELIVERED', at: '2026-04-06T09:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 31500,
      marketplaceFeeCents: 4725,   // 15%
      shippingCents: 0,
      otherFeesCents: 375,
      productCostCents: 19200,
    },
  },
  {
    id: 'ord-012',
    externalId: 'SPE-200006',
    marketplace: 'SHOPEE',
    status: 'CANCELLED',
    totalAmountCents: 6200,
    shippingCostCents: 700,
    createdAt: '2026-04-04T14:00:00Z',
    updatedAt: '2026-04-04T16:00:00Z',
    netMarginCents: null,
    netMarginPercent: null,
    reconciliationStatus: null,
    items: [{ id: 'item-012', title: 'Mousepad Gamer XL', quantity: 1, unitPriceCents: 6200 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-04T14:00:00Z' },
      { status: 'CANCELLED', at: '2026-04-04T16:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 6200,
      marketplaceFeeCents: 930,
      shippingCents: 700,
      otherFeesCents: 0,
      productCostCents: null,
    },
  },
  {
    id: 'ord-013',
    externalId: 'MLB-100007',
    marketplace: 'MERCADO_LIVRE',
    status: 'DELIVERED',
    totalAmountCents: 15900,
    shippingCostCents: 1200,
    createdAt: '2026-04-03T08:00:00Z',
    updatedAt: '2026-04-05T10:00:00Z',
    netMarginCents: 3800,
    netMarginPercent: 2390,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-013', title: 'Headset Gamer RGB', quantity: 1, unitPriceCents: 15900 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-03T08:00:00Z' },
      { status: 'PAID', at: '2026-04-03T08:20:00Z' },
      { status: 'SHIPPED', at: '2026-04-04T09:00:00Z' },
      { status: 'DELIVERED', at: '2026-04-05T10:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 15900,
      marketplaceFeeCents: 2385,   // 15%
      shippingCents: 1200,
      otherFeesCents: 200,
      productCostCents: 8315,
    },
  },
  {
    id: 'ord-014',
    externalId: 'SPE-200007',
    marketplace: 'SHOPEE',
    status: 'DELIVERED',
    totalAmountCents: 2890,
    shippingCostCents: 0,
    createdAt: '2026-04-03T10:30:00Z',
    updatedAt: '2026-04-04T09:00:00Z',
    netMarginCents: 680,
    netMarginPercent: 2353,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-014', title: 'Cabo HDMI 2m', quantity: 2, unitPriceCents: 1445 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-03T10:30:00Z' },
      { status: 'PAID', at: '2026-04-03T10:35:00Z' },
      { status: 'SHIPPED', at: '2026-04-03T16:00:00Z' },
      { status: 'DELIVERED', at: '2026-04-04T09:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 2890,
      marketplaceFeeCents: 434,    // 15%
      shippingCents: 0,
      otherFeesCents: 50,
      productCostCents: 1726,
    },
  },
  {
    id: 'ord-015',
    externalId: 'MLB-100008',
    marketplace: 'MERCADO_LIVRE',
    status: 'PAID',
    totalAmountCents: 55000,
    shippingCostCents: 3000,
    createdAt: '2026-04-03T13:00:00Z',
    updatedAt: '2026-04-04T11:00:00Z',
    netMarginCents: null,
    netMarginPercent: null,
    reconciliationStatus: 'UNMATCHED_SALE',
    items: [{ id: 'item-015', title: 'Monitor 27" 144Hz', quantity: 1, unitPriceCents: 55000 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-03T13:00:00Z' },
      { status: 'PAID', at: '2026-04-04T11:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 55000,
      marketplaceFeeCents: 8250,   // 15%
      shippingCents: 3000,
      otherFeesCents: 500,
      productCostCents: null,
    },
  },
  {
    id: 'ord-015b',
    externalId: 'MLB-100008B',
    marketplace: 'MERCADO_LIVRE',
    status: 'SHIPPED',
    totalAmountCents: 55000,
    shippingCostCents: 3000,
    createdAt: '2026-04-03T13:00:00Z',
    updatedAt: '2026-04-04T11:00:00Z',
    netMarginCents: null,
    netMarginPercent: null,
    reconciliationStatus: 'UNMATCHED_SALE',
    items: [{ id: 'item-015b', title: 'Monitor 27" 144Hz', quantity: 1, unitPriceCents: 55000 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-03T13:00:00Z' },
      { status: 'PAID', at: '2026-04-04T11:00:00Z' },
      { status: 'SHIPPED', at: '2026-04-04T14:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 55000,
      marketplaceFeeCents: 8250,   // 15%
      shippingCents: 3000,
      otherFeesCents: 500,
      productCostCents: null,
    },
  },
  {
    id: 'ord-016',
    externalId: 'SPE-200008',
    marketplace: 'SHOPEE',
    status: 'PAID',
    totalAmountCents: 11900,
    shippingCostCents: 1500,
    createdAt: '2026-04-02T09:00:00Z',
    updatedAt: '2026-04-02T09:00:00Z',
    netMarginCents: 2900,
    netMarginPercent: 2437,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-016', title: 'Teclado Sem Fio', quantity: 1, unitPriceCents: 11900 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-02T09:00:00Z' },
      { status: 'PAID', at: '2026-04-02T09:05:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 11900,
      marketplaceFeeCents: 1785,   // 15%
      shippingCents: 1500,
      otherFeesCents: 150,
      productCostCents: 5565,
    },
  },
  {
    id: 'ord-017',
    externalId: 'MLB-100009',
    marketplace: 'MERCADO_LIVRE',
    status: 'DELIVERED',
    totalAmountCents: 27800,
    shippingCostCents: 0,
    createdAt: '2026-04-02T11:30:00Z',
    updatedAt: '2026-04-04T08:00:00Z',
    netMarginCents: 6100,
    netMarginPercent: 2194,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-017', title: 'Cadeira Gamer Ergonômica', quantity: 1, unitPriceCents: 27800 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-02T11:30:00Z' },
      { status: 'PAID', at: '2026-04-02T11:45:00Z' },
      { status: 'SHIPPED', at: '2026-04-03T09:00:00Z' },
      { status: 'DELIVERED', at: '2026-04-04T08:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 27800,
      marketplaceFeeCents: 4170,   // 15%
      shippingCents: 0,
      otherFeesCents: 330,
      productCostCents: 17200,
    },
  },
  {
    id: 'ord-018',
    externalId: 'SPE-200009',
    marketplace: 'SHOPEE',
    status: 'CANCELLED',
    totalAmountCents: 3400,
    shippingCostCents: 400,
    createdAt: '2026-04-06T10:00:00Z',
    updatedAt: '2026-04-06T12:00:00Z',
    netMarginCents: null,
    netMarginPercent: null,
    reconciliationStatus: null,
    items: [{ id: 'item-018', title: 'Película de Vidro', quantity: 3, unitPriceCents: 1133 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-06T10:00:00Z' },
      { status: 'CANCELLED', at: '2026-04-06T12:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 3400,
      marketplaceFeeCents: 510,
      shippingCents: 400,
      otherFeesCents: 0,
      productCostCents: null,
    },
  },
  {
    id: 'ord-019',
    externalId: 'MLB-100010',
    marketplace: 'MERCADO_LIVRE',
    status: 'RETURNED',
    totalAmountCents: 8900,
    shippingCostCents: 1000,
    createdAt: '2026-04-01T08:00:00Z',
    updatedAt: '2026-04-09T10:00:00Z',
    netMarginCents: -2100,
    netMarginPercent: -2360,
    reconciliationStatus: 'AMOUNT_MISMATCH',
    items: [{ id: 'item-019', title: 'Microfone Condensador', quantity: 1, unitPriceCents: 8900 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-01T08:00:00Z' },
      { status: 'PAID', at: '2026-04-01T08:20:00Z' },
      { status: 'SHIPPED', at: '2026-04-02T10:00:00Z' },
      { status: 'DELIVERED', at: '2026-04-04T11:00:00Z' },
      { status: 'RETURNED', at: '2026-04-09T10:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 8900,
      marketplaceFeeCents: 1335,   // 15%
      shippingCents: 1000,
      otherFeesCents: 165,
      productCostCents: null,
    },
  },
  {
    id: 'ord-020',
    externalId: 'SPE-200010',
    marketplace: 'SHOPEE',
    status: 'DELIVERED',
    totalAmountCents: 14200,
    shippingCostCents: 0,
    createdAt: '2026-04-01T14:00:00Z',
    updatedAt: '2026-04-03T09:00:00Z',
    netMarginCents: 3400,
    netMarginPercent: 2394,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-020', title: 'Placa de Captura HDMI', quantity: 1, unitPriceCents: 14200 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-01T14:00:00Z' },
      { status: 'PAID', at: '2026-04-01T14:10:00Z' },
      { status: 'SHIPPED', at: '2026-04-02T09:00:00Z' },
      { status: 'DELIVERED', at: '2026-04-03T09:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 14200,
      marketplaceFeeCents: 2130,   // 15%
      shippingCents: 0,
      otherFeesCents: 170,
      productCostCents: 8500,
    },
  },
  {
    id: 'ord-021',
    externalId: 'MLB-100011',
    marketplace: 'MERCADO_LIVRE',
    status: 'DELIVERED',
    totalAmountCents: 9500,
    shippingCostCents: 800,
    createdAt: '2026-03-31T09:00:00Z',
    updatedAt: '2026-04-02T10:00:00Z',
    netMarginCents: 2300,
    netMarginPercent: 2421,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-021', title: 'Suporte de Notebook', quantity: 1, unitPriceCents: 9500 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-03-31T09:00:00Z' },
      { status: 'PAID', at: '2026-03-31T09:15:00Z' },
      { status: 'SHIPPED', at: '2026-04-01T08:00:00Z' },
      { status: 'DELIVERED', at: '2026-04-02T10:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 9500,
      marketplaceFeeCents: 1425,   // 15%
      shippingCents: 800,
      otherFeesCents: 125,
      productCostCents: 4850,
    },
  },
  {
    id: 'ord-022',
    externalId: 'SPE-200011',
    marketplace: 'SHOPEE',
    status: 'SHIPPED',
    totalAmountCents: 6700,
    shippingCostCents: 700,
    createdAt: '2026-03-31T13:00:00Z',
    updatedAt: '2026-04-01T09:00:00Z',
    netMarginCents: 1500,
    netMarginPercent: 2239,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-022', title: 'Carregador Veicular 65W', quantity: 1, unitPriceCents: 6700 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-03-31T13:00:00Z' },
      { status: 'PAID', at: '2026-03-31T13:10:00Z' },
      { status: 'SHIPPED', at: '2026-04-01T09:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 6700,
      marketplaceFeeCents: 1005,   // 15%
      shippingCents: 700,
      otherFeesCents: 100,
      productCostCents: 3395,
    },
  },
  {
    id: 'ord-023',
    externalId: 'MLB-100012',
    marketplace: 'MERCADO_LIVRE',
    status: 'PENDING',
    totalAmountCents: 34500,
    shippingCostCents: 2000,
    createdAt: '2026-04-09T01:00:00Z',
    updatedAt: '2026-04-09T01:00:00Z',
    netMarginCents: null,
    netMarginPercent: null,
    reconciliationStatus: null,
    items: [{ id: 'item-023', title: 'Impressora a Laser', quantity: 1, unitPriceCents: 34500 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-09T01:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 34500,
      marketplaceFeeCents: 5175,   // 15%
      shippingCents: 2000,
      otherFeesCents: 400,
      productCostCents: null,
    },
  },
  {
    id: 'ord-024',
    externalId: 'SPE-200012',
    marketplace: 'SHOPEE',
    status: 'DELIVERED',
    totalAmountCents: 4100,
    shippingCostCents: 500,
    createdAt: '2026-03-30T10:00:00Z',
    updatedAt: '2026-04-01T08:00:00Z',
    netMarginCents: 980,
    netMarginPercent: 2390,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-024', title: 'Cooler para CPU', quantity: 1, unitPriceCents: 4100 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-03-30T10:00:00Z' },
      { status: 'PAID', at: '2026-03-30T10:10:00Z' },
      { status: 'SHIPPED', at: '2026-03-31T08:00:00Z' },
      { status: 'DELIVERED', at: '2026-04-01T08:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 4100,
      marketplaceFeeCents: 615,    // 15%
      shippingCents: 500,
      otherFeesCents: 55,
      productCostCents: 1950,
    },
  },
  {
    id: 'ord-025',
    externalId: 'MLB-100013',
    marketplace: 'MERCADO_LIVRE',
    status: 'DELIVERED',
    totalAmountCents: 76200,
    shippingCostCents: 0,
    createdAt: '2026-03-30T12:00:00Z',
    updatedAt: '2026-04-01T14:00:00Z',
    netMarginCents: 16800,
    netMarginPercent: 2205,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-025', title: 'TV Smart 50"', quantity: 1, unitPriceCents: 76200 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-03-30T12:00:00Z' },
      { status: 'PAID', at: '2026-03-30T12:20:00Z' },
      { status: 'SHIPPED', at: '2026-03-31T10:00:00Z' },
      { status: 'DELIVERED', at: '2026-04-01T14:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 76200,
      marketplaceFeeCents: 11430,  // 15%
      shippingCents: 0,
      otherFeesCents: 770,
      productCostCents: 47200,
    },
  },
  {
    id: 'ord-026',
    externalId: 'SPE-200013',
    marketplace: 'SHOPEE',
    status: 'CANCELLED',
    totalAmountCents: 2200,
    shippingCostCents: 300,
    createdAt: '2026-04-07T17:00:00Z',
    updatedAt: '2026-04-07T19:00:00Z',
    netMarginCents: null,
    netMarginPercent: null,
    reconciliationStatus: null,
    items: [{ id: 'item-026', title: 'Suporte de Parede TV', quantity: 1, unitPriceCents: 2200 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-07T17:00:00Z' },
      { status: 'CANCELLED', at: '2026-04-07T19:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 2200,
      marketplaceFeeCents: 330,
      shippingCents: 300,
      otherFeesCents: 0,
      productCostCents: null,
    },
  },
  {
    id: 'ord-027',
    externalId: 'MLB-100014',
    marketplace: 'MERCADO_LIVRE',
    status: 'DELIVERED',
    totalAmountCents: 19800,
    shippingCostCents: 1500,
    createdAt: '2026-03-29T09:00:00Z',
    updatedAt: '2026-03-31T10:00:00Z',
    netMarginCents: 4600,
    netMarginPercent: 2323,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-027', title: 'Pen Drive 128GB', quantity: 4, unitPriceCents: 4950 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-03-29T09:00:00Z' },
      { status: 'PAID', at: '2026-03-29T09:10:00Z' },
      { status: 'SHIPPED', at: '2026-03-30T08:00:00Z' },
      { status: 'DELIVERED', at: '2026-03-31T10:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 19800,
      marketplaceFeeCents: 2970,   // 15%
      shippingCents: 1500,
      otherFeesCents: 230,
      productCostCents: 10500,
    },
  },
  {
    id: 'ord-028',
    externalId: 'SPE-200014',
    marketplace: 'SHOPEE',
    status: 'PAID',
    totalAmountCents: 8200,
    shippingCostCents: 900,
    createdAt: '2026-03-29T14:00:00Z',
    updatedAt: '2026-03-29T14:00:00Z',
    netMarginCents: 1900,
    netMarginPercent: 2317,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-028', title: 'Fonte ATX 650W', quantity: 1, unitPriceCents: 8200 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-03-29T14:00:00Z' },
      { status: 'PAID', at: '2026-03-29T14:05:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 8200,
      marketplaceFeeCents: 1230,   // 15%
      shippingCents: 900,
      otherFeesCents: 100,
      productCostCents: 4070,
    },
  },
  {
    id: 'ord-029',
    externalId: 'MLB-100015',
    marketplace: 'MERCADO_LIVRE',
    status: 'SHIPPED',
    totalAmountCents: 47600,
    shippingCostCents: 2500,
    createdAt: '2026-03-28T10:00:00Z',
    updatedAt: '2026-03-29T08:00:00Z',
    netMarginCents: 10300,
    netMarginPercent: 2164,
    reconciliationStatus: 'UNMATCHED_SALE',
    items: [{ id: 'item-029', title: 'Placa de Vídeo RTX', quantity: 1, unitPriceCents: 47600 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-03-28T10:00:00Z' },
      { status: 'PAID', at: '2026-03-28T10:20:00Z' },
      { status: 'SHIPPED', at: '2026-03-29T08:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 47600,
      marketplaceFeeCents: 7140,   // 15%
      shippingCents: 2500,
      otherFeesCents: 460,
      productCostCents: 27200,
    },
  },
  {
    id: 'ord-030',
    externalId: 'SPE-200015',
    marketplace: 'SHOPEE',
    status: 'DELIVERED',
    totalAmountCents: 5600,
    shippingCostCents: 600,
    createdAt: '2026-03-28T13:00:00Z',
    updatedAt: '2026-03-30T09:00:00Z',
    netMarginCents: 1320,
    netMarginPercent: 2357,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-030', title: 'Mesa Digitalizadora', quantity: 1, unitPriceCents: 5600 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-03-28T13:00:00Z' },
      { status: 'PAID', at: '2026-03-28T13:10:00Z' },
      { status: 'SHIPPED', at: '2026-03-29T09:00:00Z' },
      { status: 'DELIVERED', at: '2026-03-30T09:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 5600,
      marketplaceFeeCents: 840,    // 15%
      shippingCents: 600,
      otherFeesCents: 70,
      productCostCents: 2770,
    },
  },
  {
    id: 'ord-031',
    externalId: 'MLB-100016',
    marketplace: 'MERCADO_LIVRE',
    status: 'DELIVERED',
    totalAmountCents: 13400,
    shippingCostCents: 1000,
    createdAt: '2026-03-27T09:00:00Z',
    updatedAt: '2026-03-29T10:00:00Z',
    netMarginCents: 3100,
    netMarginPercent: 2313,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-031', title: 'Controle PS5 DualSense', quantity: 1, unitPriceCents: 13400 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-03-27T09:00:00Z' },
      { status: 'PAID', at: '2026-03-27T09:15:00Z' },
      { status: 'SHIPPED', at: '2026-03-28T08:00:00Z' },
      { status: 'DELIVERED', at: '2026-03-29T10:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 13400,
      marketplaceFeeCents: 2010,   // 15%
      shippingCents: 1000,
      otherFeesCents: 190,
      productCostCents: 7100,
    },
  },
  {
    id: 'ord-032',
    externalId: 'SPE-200016',
    marketplace: 'SHOPEE',
    status: 'RETURNED',
    totalAmountCents: 7800,
    shippingCostCents: 800,
    createdAt: '2026-04-02T08:00:00Z',
    updatedAt: '2026-04-09T09:00:00Z',
    netMarginCents: -1800,
    netMarginPercent: -2308,
    reconciliationStatus: 'AMOUNT_MISMATCH',
    items: [{ id: 'item-032', title: 'Bateria Externa 20000mAh', quantity: 1, unitPriceCents: 7800 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-02T08:00:00Z' },
      { status: 'PAID', at: '2026-04-02T08:10:00Z' },
      { status: 'SHIPPED', at: '2026-04-03T10:00:00Z' },
      { status: 'DELIVERED', at: '2026-04-05T09:00:00Z' },
      { status: 'RETURNED', at: '2026-04-09T09:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 7800,
      marketplaceFeeCents: 1170,   // 15%
      shippingCents: 800,
      otherFeesCents: 100,
      productCostCents: null,
    },
  },
  {
    id: 'ord-033',
    externalId: 'MLB-100017',
    marketplace: 'MERCADO_LIVRE',
    status: 'PENDING',
    totalAmountCents: 62000,
    shippingCostCents: 0,
    createdAt: '2026-04-07T06:00:00Z',
    updatedAt: '2026-04-07T06:00:00Z',
    netMarginCents: null,
    netMarginPercent: null,
    reconciliationStatus: null,
    items: [{ id: 'item-033', title: 'iPhone 14 128GB', quantity: 1, unitPriceCents: 62000 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-07T06:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 62000,
      marketplaceFeeCents: 9300,   // 15%
      shippingCents: 0,
      otherFeesCents: 600,
      productCostCents: null,
    },
  },
  {
    id: 'ord-034',
    externalId: 'SPE-200017',
    marketplace: 'SHOPEE',
    status: 'DELIVERED',
    totalAmountCents: 3800,
    shippingCostCents: 400,
    createdAt: '2026-03-26T10:00:00Z',
    updatedAt: '2026-03-28T09:00:00Z',
    netMarginCents: 890,
    netMarginPercent: 2342,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-034', title: 'Adaptador Bluetooth USB', quantity: 1, unitPriceCents: 3800 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-03-26T10:00:00Z' },
      { status: 'PAID', at: '2026-03-26T10:05:00Z' },
      { status: 'SHIPPED', at: '2026-03-27T09:00:00Z' },
      { status: 'DELIVERED', at: '2026-03-28T09:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 3800,
      marketplaceFeeCents: 570,    // 15%
      shippingCents: 400,
      otherFeesCents: 50,
      productCostCents: 1890,
    },
  },
  {
    id: 'ord-035',
    externalId: 'MLB-100018',
    marketplace: 'MERCADO_LIVRE',
    status: 'PAID',
    totalAmountCents: 16700,
    shippingCostCents: 1300,
    createdAt: '2026-03-26T13:00:00Z',
    updatedAt: '2026-03-26T13:00:00Z',
    netMarginCents: 3900,
    netMarginPercent: 2335,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-035', title: 'Roteador Wi-Fi 6', quantity: 1, unitPriceCents: 16700 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-03-26T13:00:00Z' },
      { status: 'PAID', at: '2026-03-26T13:08:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 16700,
      marketplaceFeeCents: 2505,   // 15%
      shippingCents: 1300,
      otherFeesCents: 195,
      productCostCents: 8800,
    },
  },
  {
    id: 'ord-036',
    externalId: 'SPE-200018',
    marketplace: 'SHOPEE',
    status: 'CANCELLED',
    totalAmountCents: 4900,
    shippingCostCents: 550,
    createdAt: '2026-04-08T08:00:00Z',
    updatedAt: '2026-04-08T09:30:00Z',
    netMarginCents: null,
    netMarginPercent: null,
    reconciliationStatus: null,
    items: [{ id: 'item-036', title: 'Gabinete ATX Mid Tower', quantity: 1, unitPriceCents: 4900 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-04-08T08:00:00Z' },
      { status: 'CANCELLED', at: '2026-04-08T09:30:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 4900,
      marketplaceFeeCents: 735,
      shippingCents: 550,
      otherFeesCents: 0,
      productCostCents: null,
    },
  },
  {
    id: 'ord-037',
    externalId: 'MLB-100019',
    marketplace: 'MERCADO_LIVRE',
    status: 'DELIVERED',
    totalAmountCents: 38900,
    shippingCostCents: 0,
    createdAt: '2026-03-25T09:00:00Z',
    updatedAt: '2026-03-27T10:00:00Z',
    netMarginCents: 8900,
    netMarginPercent: 2289,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-037', title: 'Console Nintendo Switch', quantity: 1, unitPriceCents: 38900 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-03-25T09:00:00Z' },
      { status: 'PAID', at: '2026-03-25T09:20:00Z' },
      { status: 'SHIPPED', at: '2026-03-26T10:00:00Z' },
      { status: 'DELIVERED', at: '2026-03-27T10:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 38900,
      marketplaceFeeCents: 5835,   // 15%
      shippingCents: 0,
      otherFeesCents: 465,
      productCostCents: 23700,
    },
  },
  {
    id: 'ord-038',
    externalId: 'SPE-200019',
    marketplace: 'SHOPEE',
    status: 'SHIPPED',
    totalAmountCents: 9200,
    shippingCostCents: 1000,
    createdAt: '2026-03-25T12:00:00Z',
    updatedAt: '2026-03-26T08:00:00Z',
    netMarginCents: 2100,
    netMarginPercent: 2283,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-038', title: 'Caderno Smart A4', quantity: 5, unitPriceCents: 1840 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-03-25T12:00:00Z' },
      { status: 'PAID', at: '2026-03-25T12:05:00Z' },
      { status: 'SHIPPED', at: '2026-03-26T08:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 9200,
      marketplaceFeeCents: 1380,   // 15%
      shippingCents: 1000,
      otherFeesCents: 120,
      productCostCents: 4600,
    },
  },
  {
    id: 'ord-039',
    externalId: 'MLB-100020',
    marketplace: 'MERCADO_LIVRE',
    status: 'DELIVERED',
    totalAmountCents: 24600,
    shippingCostCents: 2000,
    createdAt: '2026-03-24T10:00:00Z',
    updatedAt: '2026-03-26T11:00:00Z',
    netMarginCents: 5700,
    netMarginPercent: 2317,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-039', title: 'Memória RAM 32GB DDR5', quantity: 1, unitPriceCents: 24600 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-03-24T10:00:00Z' },
      { status: 'PAID', at: '2026-03-24T10:15:00Z' },
      { status: 'SHIPPED', at: '2026-03-25T09:00:00Z' },
      { status: 'DELIVERED', at: '2026-03-26T11:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 24600,
      marketplaceFeeCents: 3690,   // 15%
      shippingCents: 2000,
      otherFeesCents: 310,
      productCostCents: 12900,
    },
  },
  {
    id: 'ord-040',
    externalId: 'SPE-200020',
    marketplace: 'SHOPEE',
    status: 'DELIVERED',
    totalAmountCents: 6100,
    shippingCostCents: 650,
    createdAt: '2026-03-24T14:00:00Z',
    updatedAt: '2026-03-26T09:00:00Z',
    netMarginCents: 1400,
    netMarginPercent: 2295,
    reconciliationStatus: 'MATCHED',
    items: [{ id: 'item-040', title: 'Leitor de Cartão SD', quantity: 2, unitPriceCents: 3050 }],
    statusHistory: [
      { status: 'PENDING', at: '2026-03-24T14:00:00Z' },
      { status: 'PAID', at: '2026-03-24T14:05:00Z' },
      { status: 'SHIPPED', at: '2026-03-25T10:00:00Z' },
      { status: 'DELIVERED', at: '2026-03-26T09:00:00Z' },
    ],
    financialBreakdown: {
      grossRevenueCents: 6100,
      marketplaceFeeCents: 915,    // 15%
      shippingCents: 650,
      otherFeesCents: 85,
      productCostCents: 3050,
    },
  },
];

// Keep public demo dates recent while preserving the original event intervals.
const demoShift = Date.now() - new Date('2026-04-09T23:59:59Z').getTime();
const shiftDate = (date: string) => new Date(new Date(date).getTime() + demoShift).toISOString();
for (const order of MOCK_ORDERS) {
  order.createdAt = shiftDate(order.createdAt);
  order.updatedAt = shiftDate(order.updatedAt);
  order.statusHistory = order.statusHistory?.map(event => ({ ...event, at: shiftDate(event.at) }));
}

// ---------------------------------------------------------------------------
// Filter logic
// ---------------------------------------------------------------------------

export function filterMockOrders(
  orders: Order[],
  params: UseOrdersParams
): Order[] {
  return orders.filter((order) => {
    if (params.marketplace && order.marketplace !== params.marketplace) return false;
    if (params.status && order.status !== params.status) return false;
    if (
      params.search &&
      !order.externalId.toLowerCase().includes(params.search.toLowerCase())
    )
      return false;
    if (params.dateFrom && order.createdAt.slice(0, 10) < params.dateFrom) return false;
    if (params.dateTo && order.createdAt.slice(0, 10) > params.dateTo) return false;
    if (params.minAmountCents !== undefined && order.totalAmountCents < params.minAmountCents)
      return false;
    if (params.maxAmountCents !== undefined && order.totalAmountCents > params.maxAmountCents)
      return false;
    return true;
  });
}

// ---------------------------------------------------------------------------
// Paginated response
// ---------------------------------------------------------------------------

export function mockOrdersResponse(params: UseOrdersParams): OrdersResponse {
  let filtered = filterMockOrders(MOCK_ORDERS, params);
  const limit = params.limit ?? 20;

  // reconciliation filter
  if (params.reconciliation) {
    filtered = filtered.filter((o) => o.reconciliationStatus === params.reconciliation);
  }
  // attentionPreset filter
  if (params.attentionPreset) {
    switch (params.attentionPreset) {
      case 'divergences':
        filtered = filtered.filter((o) => o.reconciliationStatus === 'UNMATCHED_SALE' || o.reconciliationStatus === 'AMOUNT_MISMATCH');
        break;
      case 'negativeMargin':
        filtered = filtered.filter((o) => o.netMarginCents !== null && o.netMarginCents < 0);
        break;
      case 'stalePending':
        filtered = filtered.filter((o) => o.status === 'PENDING' && new Date(o.createdAt) < new Date(today.getTime() - 3 * 24 * 60 * 60 * 1000));
        break;
      case 'cancelledLast7d':
        filtered = filtered.filter((o) => o.status === 'CANCELLED' && new Date(o.createdAt) >= new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000));
        break;
      case 'returnedThisMonth':
        filtered = filtered.filter((o) => o.status === 'RETURNED' && new Date(o.createdAt).getMonth() === today.getMonth());
        break;
    }
  }

  let startIndex = 0;
  if (params.cursor) {
    const idx = filtered.findIndex((o) => o.id === params.cursor);
    if (idx !== -1) startIndex = idx;
  }

  const page = filtered.slice(startIndex, startIndex + limit);
  const nextIndex = startIndex + limit;
  const nextCursor = nextIndex < filtered.length ? filtered[nextIndex].id : null;

  return {
    data: page,
    meta: {
      nextCursor,
      total: filtered.length,
      requestId: 'mock-req-1',
    },
  };
}

// ---------------------------------------------------------------------------
// KPI aggregates
// ---------------------------------------------------------------------------

export function mockOrdersKpis(params: UseOrdersParams): OrdersKpisResponse {
  const filtered = filterMockOrders(MOCK_ORDERS, params);
  const total = filtered.length;

  const grossRevenueCents = filtered.reduce((sum, o) => sum + o.totalAmountCents, 0);
  const averageTicketCents = total > 0 ? Math.round(grossRevenueCents / total) : 0;
  const totalShippingCostCents = filtered.reduce((sum, o) => sum + o.shippingCostCents, 0);

  // Net profit: partial sum (skip nulls), null only if all are null
  const ordersWithMargin = filtered.filter((o) => o.netMarginCents !== null);
  const netProfitCents =
    ordersWithMargin.length > 0
      ? ordersWithMargin.reduce((sum, o) => sum + (o.netMarginCents as number), 0)
      : null;

  // Average margin: average of non-null percents, null if all null
  const ordersWithMarginPct = filtered.filter((o) => o.netMarginPercent !== null);
  const averageMarginPercent =
    ordersWithMarginPct.length > 0
      ? Math.round(
          ordersWithMarginPct.reduce((sum, o) => sum + (o.netMarginPercent as number), 0) /
            ordersWithMarginPct.length
        )
      : null;

  // Cancellation rate: integer 2dp (e.g. 500 = 5.00%)
  const cancelledCount = filtered.filter((o) => o.status === 'CANCELLED').length;
  const cancellationRate = total > 0 ? Math.round((cancelledCount / total) * 10000) : 0;

  // Reconciliation counts
  const matched = filtered.filter((o) => o.reconciliationStatus === 'MATCHED').length;
  const unmatchedSale = filtered.filter((o) => o.reconciliationStatus === 'UNMATCHED_SALE').length;
  const amountMismatch = filtered.filter((o) => o.reconciliationStatus === 'AMOUNT_MISMATCH').length;

  // Divergent amount: sum of absolute netMarginCents for AMOUNT_MISMATCH orders that have negative margin
  const divergentAmountCents = filtered
    .filter((o) => o.reconciliationStatus === 'AMOUNT_MISMATCH' && o.netMarginCents !== null)
    .reduce((sum, o) => sum + Math.abs(o.netMarginCents as number), 0);

  // Attention flags
  const negativeMargin = filtered.filter(
    (o) => o.netMarginCents !== null && (o.netMarginCents as number) < 0
  ).length;

  // Stale pending: PENDING orders created > 72h (3 days) before reference date
  const stalePendingThreshold = new Date(today.getTime() - 3 * 24 * 60 * 60 * 1000);
  const stalePending = filtered.filter((o) => {
    if (o.status !== 'PENDING') return false;
    return new Date(o.createdAt) < stalePendingThreshold;
  }).length;

  // Cancelled in last 7 days
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const cancelledLast7d = filtered.filter((o) => {
    if (o.status !== 'CANCELLED') return false;
    return new Date(o.createdAt) >= sevenDaysAgo;
  }).length;

  // Returned this month (April 2026)
  const thisMonthPrefix = today.toISOString().slice(0, 7); // '2026-04'
  const returnedThisMonth = filtered.filter((o) => {
    if (o.status !== 'RETURNED') return false;
    return o.createdAt.slice(0, 7) === thisMonthPrefix;
  }).length;

  const divergences = unmatchedSale + amountMismatch;

  return {
    data: {
      orderCount: total,
      grossRevenueCents,
      averageTicketCents,
      totalShippingCostCents,
      netProfitCents,
      averageMarginPercent,
      cancellationRate,
      reconciliation: {
        matched,
        unmatchedSale,
        amountMismatch,
        divergentAmountCents,
      },
      attention: {
        negativeMargin,
        stalePending,
        cancelledLast7d,
        returnedThisMonth,
        divergences,
      },
    },
    meta: {
      requestId: 'mock-req-1',
      computedAt: new Date().toISOString(),
    },
  };
}
