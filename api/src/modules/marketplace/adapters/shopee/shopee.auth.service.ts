import { createHmac } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MarketplaceConnection, MarketplaceType } from '@prisma/client';
import { Env } from '../../../../config/env.validation';
import { AesService } from '../../../../common/crypto/aes.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { RedisService } from '../../../redis/redis.service';

/**
 * Shopee OAuth 2.0 token exchange and lifecycle management.
 *
 * ADR-005: tokens are refreshed preemptively (not reactively).
 * Token refresh schedule for Shopee is 4 hours (ADR-005, rule 6).
 * ADR-013: access_token and refresh_token are stored AES-256-GCM encrypted.
 *
 * Shopee authentication differs from Mercado Livre in that every API request
 * must be signed with an HMAC-SHA256 signature derived from:
 *   partner_id + path + timestamp + (access_token | shop_id)
 *
 * Cache TTL = expires_in - 300 s to ensure we never serve an expired token
 * from the cache.
 */

const SHOPEE_AUTH_BASE = 'https://partner.shopeemobile.com/api/v2';
/** Seconds before expiry at which a preemptive refresh is triggered (5 min). */
const PREEMPTIVE_REFRESH_THRESHOLD_SECONDS = 300;
/** Minimum cache safety margin so a cached token is never returned stale. */
const CACHE_SAFETY_MARGIN_SECONDS = 300;

interface ShopeeTokenResponse {
  access_token: string;
  refresh_token: string;
  expire_in: number;        // seconds until access_token expires
  refresh_token_expire_in: number;
  shop_id: number;
  partner_id: number;
  error: string;
  message: string;
}

@Injectable()
export class ShopeeAuthService {
  private readonly logger = new Logger(ShopeeAuthService.name);

  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly aes: AesService,
  ) {}

  // ── Public API ──────────────────────────────────────────────────────────────

  /**
   * Exchange an authorization code for tokens and persist the connection.
   *
   * @param tenantId  Tenant that initiated the OAuth flow.
   * @param code      Authorization code returned by Shopee after user consent.
   * @param shopId    Shopee shop ID associated with the authenticated shop.
   * @returns The newly created or updated MarketplaceConnection row.
   */
  async connect(
    tenantId: string,
    code: string,
    shopId: number,
  ): Promise<MarketplaceConnection> {
    const partnerId = Number(this.config.get('SHOPEE_PARTNER_ID', { infer: true }));
    const path = '/api/v2/auth/token/get';
    const timestamp = Math.floor(Date.now() / 1000);
    const sign = this.generateSignature(path, timestamp);

    const body = { code, shop_id: shopId, partner_id: partnerId };
    const url = `${SHOPEE_AUTH_BASE}/auth/token/get?partner_id=${partnerId}&timestamp=${timestamp}&sign=${sign}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const raw = await response.text().catch(() => '');
      this.logger.error({
        message: 'Shopee auth code exchange failed',
        module: 'ShopeeAuthService',
        marketplace: 'SHOPEE',
        endpoint: url,
        httpStatus: response.status,
        responseBody: raw.slice(0, 1024),
      });
      throw new Error(
        `Shopee token exchange failed — HTTP ${response.status}: ${raw.slice(0, 256)}`,
      );
    }

    const tokenResponse: ShopeeTokenResponse = await response.json();

    if (tokenResponse.error && tokenResponse.error !== '') {
      this.logger.error({
        message: 'Shopee auth code exchange returned API error',
        module: 'ShopeeAuthService',
        marketplace: 'SHOPEE',
        endpoint: url,
        shopeeError: tokenResponse.error,
        shopeeMessage: tokenResponse.message,
      });
      throw new Error(
        `Shopee token exchange error: ${tokenResponse.error} — ${tokenResponse.message}`,
      );
    }

    const connection = await this.persistTokens(tenantId, shopId, tokenResponse);

    this.logger.log({
      message: 'Shopee OAuth connection established',
      module: 'ShopeeAuthService',
      tenantId,
      shopId,
    });

    return connection;
  }

  /**
   * Soft-delete the marketplace connection and purge the cached token.
   *
   * @param tenantId  Tenant whose Shopee connection should be removed.
   */
  async disconnect(tenantId: string): Promise<void> {
    await (this.prisma as any).marketplaceConnection.updateMany({
      where: {
        tenantId,
        marketplace: MarketplaceType.SHOPEE,
        deletedAt: null,
      },
      data: { deletedAt: new Date() },
    });

    // Purge cached token so stale data is never served after disconnect.
    await this.redis.setWithTTL(
      this.cacheKey(tenantId),
      '',
      1, // expire immediately
    );

    this.logger.log({
      message: 'Shopee connection disconnected',
      module: 'ShopeeAuthService',
      tenantId,
    });
  }

  /**
   * Return a valid, non-expired access token for the given connection.
   *
   * Resolution order:
   * 1. Redis cache (fast path — decryption not needed).
   * 2. Database decrypt (with optional preemptive refresh when < 5 min remain).
   *
   * ADR-005 rule 6: refresh is preemptive, not triggered by a 401.
   */
  async getValidToken(connection: MarketplaceConnection): Promise<string> {
    // 1. Try Redis cache first to avoid unnecessary DB reads.
    const cached = await this.redis.getOAuthToken(
      connection.tenantId,
      MarketplaceType.SHOPEE,
    );
    if (cached) {
      return cached;
    }

    // 2. Cache miss — decrypt from DB and check expiry.
    const accessToken = this.aes.decrypt(connection.accessToken);

    const needsRefresh = this.isNearExpiry(connection.expiresAt);
    if (needsRefresh) {
      // Preemptive refresh: get a fresh token before the current one expires.
      await this.refreshToken(connection);

      // Fetch updated connection to return the newly issued token.
      const updated = await (this.prisma as any).marketplaceConnection.findFirst({
        where: {
          tenantId: connection.tenantId,
          marketplace: MarketplaceType.SHOPEE,
          deletedAt: null,
        },
      });
      if (updated) {
        return this.aes.decrypt(updated.accessToken);
      }
    }

    // Token is still valid — warm the cache with the DB value.
    const ttl = this.computeCacheTtl(connection.expiresAt);
    if (ttl > 0) {
      await this.redis.setOAuthToken(
        connection.tenantId,
        MarketplaceType.SHOPEE,
        accessToken,
        ttl,
      );
    }

    return accessToken;
  }

  /**
   * POST a refresh-token grant to Shopee, then update DB + Redis.
   *
   * Implements MarketplaceAdapter#refreshToken.
   * ADR-005 rule 6: called preemptively, not after a 401.
   */
  async refreshToken(connection: MarketplaceConnection): Promise<void> {
    if (!connection.refreshToken) {
      throw new Error(
        `Cannot refresh Shopee token for tenant ${connection.tenantId}: no refresh_token stored`,
      );
    }

    const partnerId = Number(this.config.get('SHOPEE_PARTNER_ID', { infer: true }));
    const decryptedRefreshToken = this.aes.decrypt(connection.refreshToken);

    // Shopee requires the shop_id when refreshing tokens. It is stored in the
    // externalAccountId field of MarketplaceConnection (set during connect()).
    const shopId = Number((connection as any).externalAccountId ?? 0);
    if (!shopId) {
      throw new Error(
        `Cannot refresh Shopee token for tenant ${connection.tenantId}: shop_id not found in connection`,
      );
    }

    const path = '/api/v2/auth/access_token/get';
    const timestamp = Math.floor(Date.now() / 1000);
    const sign = this.generateSignature(path, timestamp);

    const body = {
      refresh_token: decryptedRefreshToken,
      shop_id: shopId,
      partner_id: partnerId,
    };

    const url = `${SHOPEE_AUTH_BASE}/auth/access_token/get?partner_id=${partnerId}&timestamp=${timestamp}&sign=${sign}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const raw = await response.text().catch(() => '');
      this.logger.error({
        message: 'Shopee token refresh failed',
        module: 'ShopeeAuthService',
        marketplace: 'SHOPEE',
        endpoint: url,
        httpStatus: response.status,
        responseBody: raw.slice(0, 1024),
      });
      throw new Error(
        `Shopee token refresh failed — HTTP ${response.status}: ${raw.slice(0, 256)}`,
      );
    }

    const tokenResponse: ShopeeTokenResponse = await response.json();

    if (tokenResponse.error && tokenResponse.error !== '') {
      this.logger.error({
        message: 'Shopee token refresh returned API error',
        module: 'ShopeeAuthService',
        marketplace: 'SHOPEE',
        shopeeError: tokenResponse.error,
        shopeeMessage: tokenResponse.message,
      });
      throw new Error(
        `Shopee token refresh error: ${tokenResponse.error} — ${tokenResponse.message}`,
      );
    }

    await this.persistTokens(connection.tenantId, shopId, tokenResponse);

    this.logger.log({
      message: 'Shopee token refreshed',
      module: 'ShopeeAuthService',
      tenantId: connection.tenantId,
      shopId,
    });
  }

  /**
   * Return the configured Shopee partner_id as a number.
   * Sub-services use this to build signed API request URLs without needing
   * direct access to ConfigService.
   */
  getPartnerId(): number {
    return Number(this.config.get('SHOPEE_PARTNER_ID', { infer: true }));
  }

  /**
   * Generate an HMAC-SHA256 signature required on every Shopee API request.
   *
   * Shopee signature formula:
   *   HMAC-SHA256(partner_key, "{partner_id}{path}{timestamp}")
   *
   * @param path       The API path including leading slash (e.g. '/api/v2/order/get_order_list').
   * @param timestamp  Unix timestamp in seconds (must match the query param).
   * @returns          Hex-encoded HMAC-SHA256 digest.
   */
  generateSignature(path: string, timestamp: number): string {
    const partnerId = this.config.get('SHOPEE_PARTNER_ID', { infer: true });
    const partnerKey = this.config.get('SHOPEE_PARTNER_KEY', { infer: true });
    const baseString = `${partnerId}${path}${timestamp}`;
    return createHmac('sha256', partnerKey).update(baseString).digest('hex');
  }

  // ── Private helpers ─────────────────────────────────────────────────────────

  /**
   * Encrypt and persist tokens to the database (upsert by tenantId + marketplace),
   * then warm the Redis cache with the plaintext access_token.
   *
   * The shop_id is stored in `externalAccountId` so it can be retrieved during
   * token refresh without requiring a separate lookup.
   */
  private async persistTokens(
    tenantId: string,
    shopId: number,
    tokenResponse: ShopeeTokenResponse,
  ): Promise<MarketplaceConnection> {
    const encryptedAccess = this.aes.encrypt(tokenResponse.access_token);
    const encryptedRefresh = this.aes.encrypt(tokenResponse.refresh_token);
    const expiresAt = new Date(
      Date.now() + tokenResponse.expire_in * 1000,
    );

    const connection = await (
      this.prisma as any
    ).marketplaceConnection.upsert({
      where: {
        tenantId_marketplace: {
          tenantId,
          marketplace: MarketplaceType.SHOPEE,
        },
      },
      update: {
        accessToken: encryptedAccess,
        refreshToken: encryptedRefresh,
        expiresAt,
        externalAccountId: String(shopId),
        deletedAt: null, // reactivate if previously disconnected
        updatedAt: new Date(),
      },
      create: {
        tenantId,
        marketplace: MarketplaceType.SHOPEE,
        accessToken: encryptedAccess,
        refreshToken: encryptedRefresh,
        expiresAt,
        externalAccountId: String(shopId),
      },
    });

    // Cache the plaintext token to avoid decrypt overhead on every request.
    const cacheTtl = Math.max(
      0,
      tokenResponse.expire_in - CACHE_SAFETY_MARGIN_SECONDS,
    );
    if (cacheTtl > 0) {
      await this.redis.setOAuthToken(
        tenantId,
        MarketplaceType.SHOPEE,
        tokenResponse.access_token,
        cacheTtl,
      );
    }

    return connection;
  }

  /**
   * Returns true when the token expires within the preemptive refresh window.
   */
  private isNearExpiry(expiresAt: Date | null): boolean {
    if (!expiresAt) return true; // unknown expiry — always refresh
    const secondsUntilExpiry = (expiresAt.getTime() - Date.now()) / 1000;
    return secondsUntilExpiry < PREEMPTIVE_REFRESH_THRESHOLD_SECONDS;
  }

  /**
   * Compute a safe cache TTL based on the token's expiresAt timestamp.
   * Returns 0 if the token is already expired or within the safety margin.
   */
  private computeCacheTtl(expiresAt: Date | null): number {
    if (!expiresAt) return 0;
    const secondsUntilExpiry = Math.floor(
      (expiresAt.getTime() - Date.now()) / 1000,
    );
    return Math.max(0, secondsUntilExpiry - CACHE_SAFETY_MARGIN_SECONDS);
  }

  /** Redis key for the Shopee access token of a given tenant. */
  private cacheKey(tenantId: string): string {
    return `oauth_token:${tenantId}:${MarketplaceType.SHOPEE}`;
  }
}
