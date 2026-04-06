import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MarketplaceConnection, MarketplaceType } from '@prisma/client';
import { Env } from '../../../../config/env.validation';
import { AesService } from '../../../../common/crypto/aes.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { RedisService } from '../../../redis/redis.service';
import { BaseAuthService } from '../base/base-auth.service';

/**
 * Mercado Livre OAuth 2.0 token exchange and lifecycle management.
 *
 * ADR-005: tokens are refreshed preemptively (not reactively).
 * ADR-013: access_token and refresh_token are stored AES-256-GCM encrypted.
 *
 * Token refresh schedule for ML is 6 hours (ADR-005, rule 6).
 * Cache TTL = expires_in - CACHE_SAFETY_MARGIN_SECONDS to ensure we never
 * serve an expired token from the cache (see BaseAuthService).
 */

const ML_TOKEN_URL = 'https://api.mercadolibre.com/oauth/token';

interface MlTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
  user_id: number;
  refresh_token: string;
}

@Injectable()
export class MercadoLivreAuthService extends BaseAuthService {
  protected readonly logger = new Logger(MercadoLivreAuthService.name);
  protected readonly marketplace = 'MERCADO_LIVRE';

  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly aes: AesService,
  ) {
    super();
  }

  // ── Public API ──────────────────────────────────────────────────────────────

  /**
   * Exchange an authorization code for tokens and persist the connection.
   *
   * @param tenantId    Tenant that initiated the OAuth flow.
   * @param code        Authorization code returned by ML after user consent.
   * @param redirectUri Must match the redirect_uri registered in the ML app.
   * @returns The newly created or updated MarketplaceConnection row.
   */
  async connect(
    tenantId: string,
    code: string,
    redirectUri: string,
  ): Promise<MarketplaceConnection> {
    const appId = this.config.get('ML_APP_ID', { infer: true });
    const clientSecret = this.config.get('ML_CLIENT_SECRET', { infer: true });

    const tokenResponse = await this.exchangeCode({
      grant_type: 'authorization_code',
      client_id: appId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
    });

    const connection = await this.persistTokens(tenantId, tokenResponse);

    this.logger.log({
      message: 'Mercado Livre OAuth connection established',
      marketplace: this.marketplace,
      tenantId,
      userId: tokenResponse.user_id,
    });

    return connection;
  }

  /**
   * Soft-delete the marketplace connection and purge the cached token.
   *
   * @param tenantId Tenant whose ML connection should be removed.
   */
  async disconnect(tenantId: string): Promise<void> {
    await (this.prisma as any).marketplaceConnection.updateMany({
      where: {
        tenantId,
        marketplace: MarketplaceType.MERCADO_LIVRE,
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
      message: 'Mercado Livre connection disconnected',
      marketplace: this.marketplace,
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
      MarketplaceType.MERCADO_LIVRE,
    );
    if (cached) {
      return cached;
    }

    // 2. Cache miss — decrypt from DB and check expiry.
    const accessToken = this.aes.decrypt(connection.accessToken);

    if (this.isNearExpiry(connection.expiresAt)) {
      // Preemptive refresh: get a fresh token before the current one expires.
      await this.refreshToken(connection);

      // Fetch updated connection to return the newly issued token.
      const updated = await (this.prisma as any).marketplaceConnection.findFirst(
        {
          where: {
            tenantId: connection.tenantId,
            marketplace: MarketplaceType.MERCADO_LIVRE,
            deletedAt: null,
          },
        },
      );
      if (updated) {
        return this.aes.decrypt(updated.accessToken);
      }
    }

    // Token is still valid — warm the cache with the DB value.
    const ttl = this.computeCacheTtl(connection.expiresAt);
    if (ttl > 0) {
      await this.redis.setOAuthToken(
        connection.tenantId,
        MarketplaceType.MERCADO_LIVRE,
        accessToken,
        ttl,
      );
    }

    return accessToken;
  }

  /**
   * POST a refresh-token grant to ML, then update DB + Redis.
   *
   * ADR-005 rule 6: called preemptively, not after a 401.
   */
  async refreshToken(connection: MarketplaceConnection): Promise<void> {
    if (!connection.refreshToken) {
      throw new Error(
        `Cannot refresh ML token for tenant ${connection.tenantId}: no refresh_token stored`,
      );
    }

    const appId = this.config.get('ML_APP_ID', { infer: true });
    const clientSecret = this.config.get('ML_CLIENT_SECRET', { infer: true });

    const decryptedRefreshToken = this.aes.decrypt(connection.refreshToken);

    const tokenResponse = await this.exchangeCode({
      grant_type: 'refresh_token',
      client_id: appId,
      client_secret: clientSecret,
      refresh_token: decryptedRefreshToken,
    });

    await this.persistTokens(connection.tenantId, tokenResponse);

    this.logger.log({
      message: 'Mercado Livre token refreshed',
      marketplace: this.marketplace,
      tenantId: connection.tenantId,
    });
  }

  // ── Private helpers ─────────────────────────────────────────────────────────

  /**
   * Perform the HTTP token exchange against ML's OAuth endpoint.
   * Uses Node.js native fetch (Node 18+).
   */
  private async exchangeCode(
    params: Record<string, string>,
  ): Promise<MlTokenResponse> {
    const body = new URLSearchParams(params);

    const response = await fetch(ML_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    if (!response.ok) {
      const raw = await response.text().catch(() => '');
      // ADR-012 rule 9: log marketplace name, endpoint, HTTP status.
      this.logger.error({
        message: 'Mercado Livre token exchange failed',
        marketplace: this.marketplace,
        endpoint: ML_TOKEN_URL,
        httpStatus: response.status,
        responseBody: raw.slice(0, 1024),
      });
      throw new Error(
        `ML token exchange failed — HTTP ${response.status}: ${raw.slice(0, 256)}`,
      );
    }

    return response.json() as Promise<MlTokenResponse>;
  }

  /**
   * Encrypt and persist tokens to the database (upsert by tenantId + marketplace),
   * then warm the Redis cache with the plaintext access_token.
   */
  private async persistTokens(
    tenantId: string,
    tokenResponse: MlTokenResponse,
  ): Promise<MarketplaceConnection> {
    const encryptedAccess = this.aes.encrypt(tokenResponse.access_token);
    const encryptedRefresh = this.aes.encrypt(tokenResponse.refresh_token);
    const expiresAt = new Date(Date.now() + tokenResponse.expires_in * 1000);

    const connection = await (
      this.prisma as any
    ).marketplaceConnection.upsert({
      where: {
        tenantId_marketplace: {
          tenantId,
          marketplace: MarketplaceType.MERCADO_LIVRE,
        },
      },
      update: {
        accessToken: encryptedAccess,
        refreshToken: encryptedRefresh,
        expiresAt,
        deletedAt: null, // reactivate if previously disconnected
        updatedAt: new Date(),
      },
      create: {
        tenantId,
        marketplace: MarketplaceType.MERCADO_LIVRE,
        accessToken: encryptedAccess,
        refreshToken: encryptedRefresh,
        expiresAt,
      },
    });

    // Cache the plaintext token to avoid decrypt overhead on every request.
    const cacheTtl = this.computeCacheTtlFromExpiresIn(tokenResponse.expires_in);
    if (cacheTtl > 0) {
      await this.redis.setOAuthToken(
        tenantId,
        MarketplaceType.MERCADO_LIVRE,
        tokenResponse.access_token,
        cacheTtl,
      );
    }

    return connection;
  }

  /** Redis key for the ML access token of a given tenant. */
  private cacheKey(tenantId: string): string {
    return `oauth_token:${tenantId}:${MarketplaceType.MERCADO_LIVRE}`;
  }
}
