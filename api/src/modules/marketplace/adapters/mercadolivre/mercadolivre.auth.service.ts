import { Injectable, Logger, ConflictException, UnauthorizedException } from '@nestjs/common';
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

  // Public API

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
    codeVerifier?: string,
  ): Promise<MarketplaceConnection> {
    const appId = this.config.get('ML_APP_ID', { infer: true });
    const clientSecret = this.config.get('ML_CLIENT_SECRET', { infer: true });

    const tokenResponse = await this.exchangeCode({
      grant_type: 'authorization_code',
      client_id: appId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
      ...(codeVerifier ? { code_verifier: codeVerifier } : {}),
    });

    const identity = await fetch('https://api.mercadolibre.com/users/me', {
      headers: { Authorization: `Bearer ${tokenResponse.access_token}` }, signal: AbortSignal.timeout(15000),
    });
    if (!identity.ok) throw new Error('Não foi possível identificar o vendedor autorizado');
    const profile = await identity.json() as { id: number; nickname: string };
    if (String(profile.id) !== String(tokenResponse.user_id)) throw new Error('Identidade do vendedor divergente');
    const connection = await this.persistTokens(tenantId, tokenResponse, profile.nickname);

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
    await this.prisma.marketplaceConnection.updateMany({
      where: {
        tenantId,
        marketplace: MarketplaceType.MERCADO_LIVRE,
        deletedAt: null,
      },
      data: { deletedAt: new Date() },
    });

    // Purge cached token so stale data is never served after disconnect.
    await this.redis.getClient().del(this.cacheKey(tenantId));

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
    const active = await this.prisma.marketplaceConnection.findFirst({ where: { id: connection.id, deletedAt: null } });
    if (!active || active.requiresReconnect) throw new UnauthorizedException('Reconecte sua conta do Mercado Livre');
    connection = active;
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
      const updated = await this.prisma.marketplaceConnection.findFirst(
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
    await this.redis.withLock(`ml-refresh:${connection.id}`, async () => {
      const current = await this.prisma.marketplaceConnection.findFirst({ where: { id: connection.id, deletedAt: null } });
      if (!current || current.requiresReconnect || !current.refreshToken) throw new UnauthorizedException('Reconecte sua conta do Mercado Livre');
      if (!this.isNearExpiry(current.expiresAt)) return;
      const tokenResponse = await this.exchangeCode({
        grant_type: 'refresh_token', client_id: this.config.get('ML_APP_ID', { infer: true }),
        client_secret: this.config.get('ML_CLIENT_SECRET', { infer: true }),
        refresh_token: this.aes.decrypt(current.refreshToken),
      }).catch(async (err) => {
        if (err instanceof UnauthorizedException) await this.prisma.marketplaceConnection.update({ where: { id: current.id }, data: { requiresReconnect: true } });
        throw err;
      });
      if (String(tokenResponse.user_id) !== current.externalAccountId) throw new UnauthorizedException('Identidade do vendedor divergente');
      await this.persistTokens(connection.tenantId, tokenResponse);
    });
  }

  // Private helpers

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
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({})) as { error?: string };
      if (error.error === 'invalid_grant') throw new UnauthorizedException('Autorização expirada ou revogada. Reconecte a conta.');
      throw new Error(`Mercado Livre recusou a autorização (HTTP ${response.status})`);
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
    accountName?: string,
  ): Promise<MarketplaceConnection> {
    if (!tokenResponse.access_token || !tokenResponse.refresh_token || !tokenResponse.user_id || !(tokenResponse.expires_in > 0)) {
      throw new Error('Resposta de autorização incompleta. Confira o acesso offline da aplicação.');
    }
    const existing = await this.prisma.marketplaceConnection.findUnique({ where: {
      tenantId_marketplace: { tenantId, marketplace: MarketplaceType.MERCADO_LIVRE },
    } });
    if (existing?.externalAccountId && existing.externalAccountId !== String(tokenResponse.user_id)) {
      throw new ConflictException('Esta empresa já possui histórico de outro vendedor. A troca de vendedor não está disponível no piloto.');
    }
    const other = await this.prisma.marketplaceConnection.findFirst({ where: {
      marketplace: MarketplaceType.MERCADO_LIVRE, externalAccountId: String(tokenResponse.user_id), tenantId: { not: tenantId },
    } });
    if (other) throw new ConflictException('Esta conta já está vinculada a outra empresa no StockBoard.');
    const encryptedAccess = this.aes.encrypt(tokenResponse.access_token);
    const encryptedRefresh = this.aes.encrypt(tokenResponse.refresh_token);
    const expiresAt = new Date(Date.now() + tokenResponse.expires_in * 1000);

    const connection = await this.prisma.marketplaceConnection.upsert({
      where: {
        tenantId_marketplace: {
          tenantId,
          marketplace: MarketplaceType.MERCADO_LIVRE,
        },
      },
      update: {
        externalAccountId: String(tokenResponse.user_id),
        ...(accountName ? { accountName } : {}),
        requiresReconnect: false,
        accessToken: encryptedAccess,
        refreshToken: encryptedRefresh,
        expiresAt,
        deletedAt: null, // reactivate if previously disconnected
        updatedAt: new Date(),
      },
      create: {
        tenantId,
        marketplace: MarketplaceType.MERCADO_LIVRE,
        externalAccountId: String(tokenResponse.user_id),
        ...(accountName ? { accountName } : {}),
        requiresReconnect: false,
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
