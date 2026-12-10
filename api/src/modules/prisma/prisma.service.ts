import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

function createPgConfig() {
  const connectionString = process.env.DATABASE_POOL_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is required');
  }

  const url = new URL(connectionString);
  const usesSupabase = url.hostname.endsWith('.supabase.co') || url.hostname.endsWith('.pooler.supabase.com');
  if (usesSupabase) {
    url.searchParams.set('sslmode', 'verify-full');
  }

  return { connectionString: usesSupabase ? url.toString() : connectionString };
}

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  private readonly _client: PrismaClient;

  constructor() {
    const adapter = new PrismaPg(createPgConfig());
    this._client = new PrismaClient({ adapter });
  }

  async onModuleInit(): Promise<void> {
    await this._client.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this._client.$disconnect();
  }

  // Model delegates

  get tenant() {
    return this._client.tenant;
  }

  get assistantDataRevision() {
    return this._client.assistantDataRevision;
  }

  get user() {
    return this._client.user;
  }

  get marketplaceConnection() {
    return this._client.marketplaceConnection;
  }

  get order() {
    return this._client.order;
  }

  get product() {
    return this._client.product;
  }

  get marketplaceStore() { return this._client.marketplaceStore; }
  get productListing() { return this._client.productListing; }

  get orderItem() {
    return this._client.orderItem;
  }

  get payment() {
    return this._client.payment;
  }

  get fee() {
    return this._client.fee;
  }

  get auditLog() {
    return this._client.auditLog;
  }

  get emailChangeRequest() {
    return this._client.emailChangeRequest;
  }

  // Utility methods

  get $transaction() {
    return this._client.$transaction.bind(this._client);
  }

  get $queryRaw() {
    return this._client.$queryRaw.bind(this._client);
  }

  get $executeRaw() {
    return this._client.$executeRaw.bind(this._client);
  }
}
