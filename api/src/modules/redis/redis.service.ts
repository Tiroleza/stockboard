import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { Env } from '../../config/env.validation';

const TTL_OAUTH_TOKEN_DEFAULT = 3600; // 1 hour — caller overrides via ttlSeconds
const TTL_SYNC_STATE = 86400; // 24 hours
const TTL_KPI_CACHE = 300; // 5 minutes

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly client: Redis | null;

  constructor(private readonly configService: ConfigService<Env, true>) {
    const redisUrl = this.configService.get('REDIS_URL', { infer: true });
    if (!redisUrl) {
      this.client = null;
      this.logger.warn({
        message: 'Redis disabled: REDIS_URL is not set',
        module: 'RedisService',
      });
      return;
    }

    const isTls = redisUrl.startsWith('rediss://');

    this.client = new Redis(redisUrl, {
      tls: isTls ? {} : undefined,
      lazyConnect: false,
      maxRetriesPerRequest: 3,
    });

    this.client.on('connect', () => {
      this.logger.log({ message: 'Redis connection established', module: 'RedisService' });
    });

    this.client.on('error', (err: Error) => {
      this.logger.error({ message: 'Redis client error', module: 'RedisService', error: err.message });
    });
  }

  // ── OAuth token cache ──────────────────────────────────────────────────────

  async getOAuthToken(tenantId: string, marketplace: string): Promise<string | null> {
    if (!this.client) return null;
    return this.client.get(`oauth_token:${tenantId}:${marketplace}`);
  }

  async setOAuthToken(
    tenantId: string,
    marketplace: string,
    token: string,
    ttlSeconds: number = TTL_OAUTH_TOKEN_DEFAULT,
  ): Promise<void> {
    if (!this.client) return;
    await this.client.set(`oauth_token:${tenantId}:${marketplace}`, token, 'EX', ttlSeconds);
  }

  // ── Sync state cache ───────────────────────────────────────────────────────

  async getSyncState(tenantId: string, marketplace: string): Promise<string | null> {
    if (!this.client) return null;
    return this.client.get(`sync_state:${tenantId}:${marketplace}`);
  }

  async setSyncState(tenantId: string, marketplace: string, state: string): Promise<void> {
    if (!this.client) return;
    await this.client.set(`sync_state:${tenantId}:${marketplace}`, state, 'EX', TTL_SYNC_STATE);
  }

  // ── KPI cache ──────────────────────────────────────────────────────────────

  async getKpiCache(tenantId: string, period: string): Promise<string | null> {
    if (!this.client) return null;
    return this.client.get(`kpi_cache:${tenantId}:${period}`);
  }

  async setKpiCache(tenantId: string, period: string, data: string): Promise<void> {
    if (!this.client) return;
    await this.client.set(`kpi_cache:${tenantId}:${period}`, data, 'EX', TTL_KPI_CACHE);
  }

  async getTimelineCache(tenantId: string, period: string): Promise<string | null> {
    if (!this.client) return null;
    return this.client.get(`kpi_timeline:${tenantId}:${period}`);
  }

  async setTimelineCache(tenantId: string, period: string, data: string): Promise<void> {
    if (!this.client) return;
    await this.client.set(`kpi_timeline:${tenantId}:${period}`, data, 'EX', TTL_KPI_CACHE);
  }

  // ── Global sync tracking (per marketplace, cross-tenant — ADR-011 /health) ─

  async getLastSyncAt(marketplace: string): Promise<string | null> {
    if (!this.client) return null;
    return this.client.get(`last_sync:${marketplace}`);
  }

  async setLastSyncAt(marketplace: string, isoTimestamp: string): Promise<void> {
    if (!this.client) return;
    await this.client.set(`last_sync:${marketplace}`, isoTimestamp, 'EX', TTL_SYNC_STATE);
  }

  async getAllLastSyncAt(marketplaces: string[]): Promise<Record<string, string | null>> {
    if (marketplaces.length === 0) return {};
    if (!this.client) {
      return Object.fromEntries(marketplaces.map((marketplace) => [marketplace, null]));
    }
    const keys = marketplaces.map((m) => `last_sync:${m}`);
    const values = await this.client.mget(...keys);
    const result: Record<string, string | null> = {};
    for (let i = 0; i < marketplaces.length; i++) {
      result[marketplaces[i]] = values[i];
    }
    return result;
  }

  // ── Generic helpers ────────────────────────────────────────────────────────

  async get(key: string): Promise<string | null> {
    if (!this.client) return null;
    return this.client.get(key);
  }

  async invalidateKpiCache(tenantId: string): Promise<void> {
    if (!this.client) return;
    await this.client.del(
      `kpi_cache:${tenantId}:7`,
      `kpi_cache:${tenantId}:30`,
      `kpi_cache:${tenantId}:90`,
      `kpi_timeline:${tenantId}:7`,
      `kpi_timeline:${tenantId}:30`,
      `kpi_timeline:${tenantId}:90`,
    );
  }

  /**
   * Check key existence — used for webhook idempotency deduplication.
   */
  async exists(key: string): Promise<boolean> {
    if (!this.client) return false;
    const result = await this.client.exists(key);
    return result === 1;
  }

  /**
   * Generic set with explicit TTL. Every cache write must have a TTL (ADR-004).
   */
  async setWithTTL(key: string, value: string, ttlSeconds: number): Promise<void> {
    if (!this.client) return;
    await this.client.set(key, value, 'EX', ttlSeconds);
  }

  /**
   * Health probe — returns true if Redis responds to PING (ADR-011).
   */
  async ping(): Promise<boolean> {
    if (!this.client) return false;
    try {
      const result = await this.client.ping();
      return result === 'PONG';
    } catch {
      return false;
    }
  }

  /**
   * Expose the underlying ioredis client for BullMQ connection reuse.
   * Do not use this for direct cache reads/writes — use the typed methods above.
   */
  getClient(): Redis {
    if (!this.client) {
      throw new Error('Redis is disabled because REDIS_URL is not set');
    }
    return this.client;
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  async onModuleDestroy(): Promise<void> {
    if (!this.client) return;
    await this.client.quit();
    this.logger.log({ message: 'Redis connection closed', module: 'RedisService' });
  }
}
