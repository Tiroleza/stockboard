/**
 * Prisma Seed Script — StockBoard Demo Data
 *
 * Generates deterministic demo data for the StockBoard dashboard.
 * Uses a seeded PRNG so re-running always produces the same dataset.
 *
 * Run via: npx prisma db seed
 * Or:      npx ts-node prisma/seed.ts
 */

import 'dotenv/config';
import { PrismaClient, MarketplaceType, OrderStatus, PaymentStatus, FeeType } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';

function createPgConfig() {
  const connectionString = process.env.DATABASE_POOL_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is required');
  }

  const host = new URL(connectionString).hostname;
  const usesSupabase = host.endsWith('.supabase.co') || host.endsWith('.pooler.supabase.com');

  return {
    connectionString,
    ...(usesSupabase ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}

const adapter = new PrismaPg(createPgConfig());
const prisma = new PrismaClient({ adapter });

// ─── Seeded PRNG (mulberry32) ──────────────────────────────────────────────────
// Deterministic pseudo-random number generator. Same seed = same data every run.

function createPrng(seed: number) {
  let s = seed;
  return function (): number {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let z = Math.imul(s ^ (s >>> 15), 1 | s);
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = createPrng(0xdeadbeef);

function randInt(min: number, max: number): number {
  return Math.floor(rand() * (max - min + 1)) + min;
}

function randChoice<T>(arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}

function randBool(probability: number): boolean {
  return rand() < probability;
}

// ─── Reference data ────────────────────────────────────────────────────────────

const PRODUCT_NAMES = [
  'Fone de Ouvido Bluetooth JBL Tune 520BT',
  'Carregador USB-C Turbo 65W GaN',
  'Capa para iPhone 15 Pro Silicone MagSafe',
  'Mouse Gamer RGB 12000 DPI Logitech G203',
  'Cabo HDMI 2.1 4K 2m Ultra High Speed',
  'Teclado Mecânico Gamer Switch Blue ABNT2',
  'SSD Externo Portátil 1TB USB 3.2 Samsung',
  'Webcam Full HD 1080p com Microfone Embutido',
  'Hub USB-C 7 em 1 com HDMI e Leitor SD',
  'Suporte Notebook Ergonômico Alumínio Ajustável',
  'Película Hidrogel iPhone 15 Pro Max',
  'Carregador Wireless 15W Magsafe Qi2',
  'Controle Xbox Series S/X sem Fio Carbon Black',
  'Headset Gamer 7.1 Surround USB HyperX Cloud',
  'Pendrive Kingston 128GB USB 3.2 Alta Velocidade',
  'Smartwatch Xiaomi Band 8 Pro AMOLED',
  'Caixa de Som Bluetooth Portátil 30W JBL Go 4',
  'Adaptador USB-C para USB-A 3.0 OTG',
  'Suporte Celular para Carro Magnético Grav',
  'Kit Limpeza Eletrônicos Pano Microfibra + Spray',
  'Mousepad Gamer XXL Antiderrapante 90x40cm',
  'Cooler Notebook até 17 pol LED RGB USB',
  'Bateria Externa 20000mAh PD 65W Anker',
  'Cabo Lightning MFi Certificado Apple 2m',
  'Câmera IP Wi-Fi Full HD Intelbras Indoor',
];

const ML_COMMISSION_RATE = 0.13; // 13% average for Mercado Livre
const SH_COMMISSION_RATE = 0.12; // 12% average for Shopee
const ADVERTISING_RATE   = 0.02; // 2% for advertising fee (OTHER)

// ─── Date helpers ──────────────────────────────────────────────────────────────

const NOW = new Date('2026-04-04T12:00:00.000Z');

/**
 * Returns a Date within the last `maxDaysAgo` days from NOW.
 * Applies light weekend seasonality: weekend days have ~40% higher probability
 * of being selected by biasing the time-of-day and accepting more weekend picks.
 */
function randomDateInPast(maxDaysAgo: number): Date {
  // Generate a base date then apply weekend bias via rejection-ish sampling
  // We pick from the range and add a slight tilt toward Sat/Sun.
  const daysAgo = rand() * maxDaysAgo;
  const base = new Date(NOW.getTime() - daysAgo * 24 * 60 * 60 * 1000);

  // Weekend bias: if it falls on a weekday, 30% chance we shift ±1 day toward the nearest weekend
  const dow = base.getUTCDay(); // 0 = Sunday, 6 = Saturday
  if (dow !== 0 && dow !== 6 && rand() < 0.30) {
    // Shift toward nearest weekend
    const shiftDays = dow <= 3 ? -dow : 7 - dow; // negative = toward Sunday, positive = toward Saturday
    base.setUTCDate(base.getUTCDate() + (shiftDays > 0 ? 1 : -1));
  }

  // Randomise time within the day (Brazilian business hours: 08:00–22:00)
  base.setUTCHours(randInt(8, 22), randInt(0, 59), randInt(0, 59), 0);
  return base;
}

function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}

// ─── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log('=== StockBoard Seed Script ===');

  // ── 1. Clean existing data (reverse FK order) ────────────────────────────────
  console.log('\n[1/7] Cleaning existing data...');
  await prisma.fee.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.marketplaceConnection.deleteMany();
  await prisma.user.deleteMany();
  await prisma.tenant.deleteMany();
  console.log('      Done.');

  // ── 2. Create Tenant ─────────────────────────────────────────────────────────
  console.log('\n[2/7] Creating tenant...');
  const tenant = await prisma.tenant.create({
    data: {
      name: 'Loja TechStore',
      createdAt: new Date(NOW.getTime() - 120 * 24 * 60 * 60 * 1000), // 120 days ago
    },
  });
  console.log(`      Tenant created: ${tenant.name} (${tenant.id})`);

  // ── 3. Create User (Owner) ───────────────────────────────────────────────────
  console.log('\n[3/7] Creating owner user...');
  // ADR-007: bcrypt cost factor 12 minimum
  const passwordHash = await bcrypt.hash('stock777@', 12);
  const user = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      email: 'stockboard@visitante.com',
      passwordHash,
      role: 'OWNER',
      createdAt: new Date(NOW.getTime() - 120 * 24 * 60 * 60 * 1000),
    },
  });
  console.log(`      User created: ${user.email} (role: ${user.role})`);

  // ── 4. Create MarketplaceConnections ─────────────────────────────────────────
  console.log('\n[4/7] Creating marketplace connections...');
  const mlConnectedAt  = new Date(NOW.getTime() - 60 * 24 * 60 * 60 * 1000); // 60 days ago
  const shConnectedAt  = new Date(NOW.getTime() - 45 * 24 * 60 * 60 * 1000); // 45 days ago

  await prisma.marketplaceConnection.createMany({
    data: [
      {
        tenantId:     tenant.id,
        marketplace:  MarketplaceType.MERCADO_LIVRE,
        // ADR-013 note: these should be AES-256 encrypted at the service layer.
        // For seed purposes we use a clearly labelled placeholder string.
        accessToken:  'dummy-encrypted-access-token-ml',
        refreshToken: 'dummy-encrypted-refresh-token-ml',
        expiresAt:    new Date(NOW.getTime() + 6 * 60 * 60 * 1000), // expires in 6h
        lastSyncAt:   new Date(NOW.getTime() - 30 * 60 * 1000),      // 30 min ago
        createdAt:    mlConnectedAt,
      },
      {
        tenantId:     tenant.id,
        marketplace:  MarketplaceType.SHOPEE,
        accessToken:  'dummy-encrypted-access-token-sh',
        refreshToken: 'dummy-encrypted-refresh-token-sh',
        expiresAt:    new Date(NOW.getTime() + 4 * 60 * 60 * 1000),
        lastSyncAt:   new Date(NOW.getTime() - 45 * 60 * 1000),
        createdAt:    shConnectedAt,
      },
    ],
  });
  console.log('      2 connections created (MERCADO_LIVRE, SHOPEE).');

  // ── 5. Create Orders with Items ──────────────────────────────────────────────
  console.log('\n[5/7] Creating ~200 orders with items...');

  // Status distribution: PAID 35%, SHIPPED 25%, DELIVERED 25%, CANCELLED 10%, PENDING 5%
  const STATUS_WEIGHTS: { status: OrderStatus; weight: number }[] = [
    { status: OrderStatus.PAID,      weight: 35 },
    { status: OrderStatus.SHIPPED,   weight: 25 },
    { status: OrderStatus.DELIVERED, weight: 25 },
    { status: OrderStatus.CANCELLED, weight: 10 },
    { status: OrderStatus.PENDING,   weight: 5  },
  ];

  function pickWeightedStatus(): OrderStatus {
    const total = STATUS_WEIGHTS.reduce((s, w) => s + w.weight, 0);
    let r = rand() * total;
    for (const { status, weight } of STATUS_WEIGHTS) {
      r -= weight;
      if (r <= 0) return status;
    }
    return OrderStatus.PAID;
  }

  const TARGET_ORDERS   = 200;
  const ML_SHARE        = 0.55; // 55% of orders on Mercado Livre
  const mlOrderCount    = Math.round(TARGET_ORDERS * ML_SHARE);   // ~110
  const shOrderCount    = TARGET_ORDERS - mlOrderCount;            // ~90

  const ordersInput: {
    marketplace: MarketplaceType;
    externalId: string;
    status: OrderStatus;
    totalAmountCents: number;
    shippingCostCents: number;
    createdAt: Date;
  }[] = [];

  for (let i = 1; i <= mlOrderCount; i++) {
    const createdAt = randomDateInPast(90);
    const totalAmountCents  = randInt(1500, 85000);
    const shippingCostCents = randBool(0.20) ? 0 : randInt(500, 3500); // 20% free shipping
    ordersInput.push({
      marketplace:      MarketplaceType.MERCADO_LIVRE,
      externalId:       `ML-${String(i).padStart(5, '0')}`,
      status:           pickWeightedStatus(),
      totalAmountCents,
      shippingCostCents,
      createdAt,
    });
  }

  for (let i = 1; i <= shOrderCount; i++) {
    const createdAt = randomDateInPast(90);
    const totalAmountCents  = randInt(1500, 85000);
    const shippingCostCents = randBool(0.25) ? 0 : randInt(500, 3500);
    ordersInput.push({
      marketplace:      MarketplaceType.SHOPEE,
      externalId:       `SH-${String(i).padStart(5, '0')}`,
      status:           pickWeightedStatus(),
      totalAmountCents,
      shippingCostCents,
      createdAt,
    });
  }

  // Create orders in a transaction, then create items immediately after
  const createdOrders: { id: string; marketplace: MarketplaceType; status: OrderStatus; totalAmountCents: number; shippingCostCents: number; createdAt: Date }[] = [];

  for (const input of ordersInput) {
    const order = await prisma.order.create({
      data: {
        tenantId:         tenant.id,
        marketplace:      input.marketplace,
        externalId:       input.externalId,
        status:           input.status,
        totalAmountCents: input.totalAmountCents,
        shippingCostCents: input.shippingCostCents,
        createdAt:        input.createdAt,
      },
    });

    // Create 1-4 items per order
    const itemCount = randInt(1, 4);
    const itemsData = [];
    let remaining = order.totalAmountCents;

    for (let j = 0; j < itemCount; j++) {
      const isLast = j === itemCount - 1;
      const quantity = randInt(1, 3);
      // For last item, use whatever is left to keep total consistent
      const unitPriceCents = isLast
        ? Math.max(500, Math.floor(remaining / quantity))
        : Math.floor((remaining * (rand() * 0.5 + 0.2)) / quantity);

      const feeCents = Math.floor(unitPriceCents * quantity * 0.05); // 5% item-level fee estimate

      itemsData.push({
        orderId:       order.id,
        externalId:    `${input.externalId}-ITEM-${j + 1}`,
        title:         randChoice(PRODUCT_NAMES),
        quantity,
        unitPriceCents: Math.max(500, unitPriceCents),
        feeCents,
        createdAt:     order.createdAt,
      });

      remaining -= unitPriceCents * quantity;
    }

    await prisma.orderItem.createMany({ data: itemsData });

    createdOrders.push({
      id:               order.id,
      marketplace:      order.marketplace,
      status:           order.status,
      totalAmountCents: order.totalAmountCents,
      shippingCostCents: order.shippingCostCents,
      createdAt:        order.createdAt,
    });
  }

  console.log(`      ${createdOrders.length} orders created with items.`);

  // ── 6. Create Payments ───────────────────────────────────────────────────────
  console.log('\n[6/7] Creating ~180 payments...');

  // Identify orders that get no payment (~10 — UNMATCHED_SALE)
  // These are orders from PAID/SHIPPED/DELIVERED bucket with no payment attached.
  const payableStatuses: OrderStatus[] = [OrderStatus.PAID, OrderStatus.SHIPPED, OrderStatus.DELIVERED];
  const payableOrders   = createdOrders.filter(o => payableStatuses.includes(o.status));
  const pendingOrders   = createdOrders.filter(o => o.status === OrderStatus.PENDING);
  const cancelledOrders = createdOrders.filter(o => o.status === OrderStatus.CANCELLED);

  // Deterministically pick 10 payable orders to have no payment (UNMATCHED_SALE)
  // We pick the first 10 from the sorted list for determinism.
  const unmatchedSaleIds = new Set(payableOrders.slice(0, 10).map(o => o.id));

  // Deterministically pick 5 orders from remaining payable orders to have AMOUNT_MISMATCH
  const matchableOrders = payableOrders.filter(o => !unmatchedSaleIds.has(o.id));
  const amountMismatchIds = new Set(matchableOrders.slice(0, 5).map(o => o.id));

  const paymentsData: {
    tenantId: string;
    orderId: string;
    externalId: string;
    marketplace: MarketplaceType;
    amountCents: number;
    status: PaymentStatus;
    paidAt: Date | null;
    createdAt: Date;
  }[] = [];

  let paymentSeq = 1;

  // Approved payments for PAID/SHIPPED/DELIVERED orders (excluding unmatched ones)
  for (const order of matchableOrders) {
    const isAmountMismatch = amountMismatchIds.has(order.id);
    // AMOUNT_MISMATCH: payment is 3–8% off from the order total
    const amountCents = isAmountMismatch
      ? Math.floor(order.totalAmountCents * (0.92 + rand() * 0.05))
      : order.totalAmountCents;

    const paidAt = addHours(order.createdAt, randInt(1, 48)); // 1-48h after order

    paymentsData.push({
      tenantId:   tenant.id,
      orderId:    order.id,
      externalId: `PAY-${String(paymentSeq++).padStart(6, '0')}`,
      marketplace: order.marketplace,
      amountCents,
      status:     PaymentStatus.APPROVED,
      paidAt,
      createdAt:  order.createdAt,
    });
  }

  // PENDING payments for PENDING orders
  for (const order of pendingOrders) {
    paymentsData.push({
      tenantId:   tenant.id,
      orderId:    order.id,
      externalId: `PAY-${String(paymentSeq++).padStart(6, '0')}`,
      marketplace: order.marketplace,
      amountCents: order.totalAmountCents,
      status:     PaymentStatus.PENDING,
      paidAt:     null,
      createdAt:  order.createdAt,
    });
  }

  // REFUNDED payments for some CANCELLED orders (~60% of cancelled)
  for (const order of cancelledOrders) {
    if (randBool(0.60)) {
      paymentsData.push({
        tenantId:   tenant.id,
        orderId:    order.id,
        externalId: `PAY-${String(paymentSeq++).padStart(6, '0')}`,
        marketplace: order.marketplace,
        amountCents: order.totalAmountCents,
        status:     PaymentStatus.REFUNDED,
        paidAt:     addHours(order.createdAt, randInt(24, 120)),
        createdAt:  order.createdAt,
      });
    }
  }

  // Insert in batches of 50 to stay within DB limits
  const BATCH_SIZE = 50;
  for (let i = 0; i < paymentsData.length; i += BATCH_SIZE) {
    await prisma.payment.createMany({ data: paymentsData.slice(i, i + BATCH_SIZE) });
  }
  console.log(`      ${paymentsData.length} payments created.`);
  console.log(`      -> ${unmatchedSaleIds.size} orders without payment (UNMATCHED_SALE scenario)`);
  console.log(`      -> ${amountMismatchIds.size} payments with AMOUNT_MISMATCH`);

  // ── 7. Create Fees ───────────────────────────────────────────────────────────
  console.log('\n[7/7] Creating fees (~400, 2 per order with payment)...');

  // Only create fees for orders that actually received an approved/refunded payment
  const ordersWithPayment = new Set(
    paymentsData
      .filter(p => p.status === PaymentStatus.APPROVED || p.status === PaymentStatus.REFUNDED)
      .map(p => p.orderId)
  );

  const feesData: {
    tenantId: string;
    orderId: string;
    type: FeeType;
    amountCents: number;
    description: string;
    createdAt: Date;
  }[] = [];

  for (const order of createdOrders) {
    if (!ordersWithPayment.has(order.id)) continue;

    const commissionRate =
      order.marketplace === MarketplaceType.MERCADO_LIVRE
        ? ML_COMMISSION_RATE + (rand() * 0.06 - 0.03) // ±3% variance around 13%
        : SH_COMMISSION_RATE + (rand() * 0.06 - 0.03); // ±3% variance around 12%

    const commissionCents = Math.floor(order.totalAmountCents * Math.max(0.08, commissionRate));
    const shippingFeeCents = order.shippingCostCents;

    // COMMISSION fee (always present)
    feesData.push({
      tenantId:    tenant.id,
      orderId:     order.id,
      type:        FeeType.COMMISSION,
      amountCents: commissionCents,
      description: order.marketplace === MarketplaceType.MERCADO_LIVRE
        ? 'Taxa de comissão Mercado Livre'
        : 'Taxa de comissão Shopee',
      createdAt:   order.createdAt,
    });

    // SHIPPING fee (always present, even if 0)
    feesData.push({
      tenantId:    tenant.id,
      orderId:     order.id,
      type:        FeeType.SHIPPING,
      amountCents: shippingFeeCents,
      description: order.marketplace === MarketplaceType.MERCADO_LIVRE
        ? 'Frete Mercado Envios'
        : 'Frete Shopee Xpress',
      createdAt:   order.createdAt,
    });

    // OTHER fee (advertising) — ~40% of orders also have this
    if (randBool(0.40)) {
      const adCents = Math.floor(order.totalAmountCents * ADVERTISING_RATE * (0.5 + rand()));
      feesData.push({
        tenantId:    tenant.id,
        orderId:     order.id,
        type:        FeeType.OTHER,
        amountCents: Math.max(50, adCents), // minimum R$0.50
        description: order.marketplace === MarketplaceType.MERCADO_LIVRE
          ? 'Anúncio Product Ads ML'
          : 'Shopee Ads - CPC',
        createdAt:   order.createdAt,
      });
    }
  }

  for (let i = 0; i < feesData.length; i += BATCH_SIZE) {
    await prisma.fee.createMany({ data: feesData.slice(i, i + BATCH_SIZE) });
  }
  console.log(`      ${feesData.length} fees created.`);

  // ── Summary ──────────────────────────────────────────────────────────────────
  console.log('\n=== Seed complete ===');
  console.log(`Tenant:                   ${tenant.name}`);
  console.log(`Login:                    stockboard@visitante.com / stock777@`);
  console.log(`Orders:                   ${createdOrders.length}`);
  console.log(`Payments:                 ${paymentsData.length}`);
  console.log(`Fees:                     ${feesData.length}`);
  console.log(`Unmatched sale orders:    ${unmatchedSaleIds.size}`);
  console.log(`Amount mismatch payments: ${amountMismatchIds.size}`);
  console.log('=====================');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
