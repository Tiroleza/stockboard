import { createHmac, timingSafeEqual } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Env } from '../../../../config/env.validation';
import { RedisService } from '../../../redis/redis.service';
import { QueueService } from '../../../queue/queue.service';

/**
 * Handles Shopee push notification webhook ingestion following the strict
 * three-step pipeline:
 *   1. HMAC-SHA256 signature validation (timing-safe comparison).
 *   2. Event deduplication via Redis (idempotent processing — ADR-005).
 *   3. Async enqueue to BullMQ sync queue — payload is NEVER processed inline.
 *
 * ADR-005: webhook endpoint must only validate + enqueue, returning as fast as
 * possible. No business logic may be executed inside this service.
 * ADR-012: invalid signatures throw immediately; no silent acceptance.
 *
 * Shopee HMAC signature computation:
 *   HMAC-SHA256(partner_key, "{partner_id}{path}{timestamp}{shop_id}{access_token}{rawBody}")
 * Note: for push notifications Shopee signs the raw request body using the
 * partner_key as the key. The exact formula matches Shopee Open Platform docs:
 *   sign = HMAC_SHA256(key=SHOPEE_PARTNER_KEY, msg=rawBody)
 */

/** Time-to-live for the Redis deduplication key — 24 hours. */
const WEBHOOK_DEDUP_TTL_SECONDS = 86400;

interface ShopeeWebhookPayload {
  code: number;        // notification type code (3=order status update, etc.)
  timestamp: number;   // Unix timestamp
  shop_id: number;     // shop that triggered the event
  data: {
    ordersn?: string;  // order serial number (present for order events)
    status?: string;   // new order status
    [key: string]: unknown;
  };
}

@Injectable()
export class ShopeeWebhookService {
  private readonly logger = new Logger(ShopeeWebhookService.name);

  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly redis: RedisService,
    private readonly queue: QueueService,
  ) {}

  // ── Public API ──────────────────────────────────────────────────────────────

  /**
   * Validate the Shopee push notification signature and enqueue a sync job.
   *
   * Implements MarketplaceAdapter#handleWebhook.
   *
   * @param payload   Raw JSON body received from Shopee's push notification service.
   * @param signature HMAC-SHA256 hex digest sent by Shopee in the `Authorization` header.
   * @throws {Error}  If the HMAC signature is invalid — never silently accepted (ADR-005).
   */
  async handleWebhook(payload: unknown, signature: string): Promise<void> {
    // ── Step 1 — Validate HMAC signature ──────────────────────────────────────
    this.verifySignature(payload, signature);

    // ── Step 2 — Parse payload and deduplicate ────────────────────────────────
    const notification = this.parsePayload(payload);

    // Build a stable dedup key from shop_id + code + timestamp + ordersn.
    // Shopee does not provide a global notification ID so we compose one.
    const orderSn = notification.data?.ordersn ?? '';
    const eventId = `${notification.shop_id}:${notification.code}:${notification.timestamp}:${orderSn}`;
    const dedupKey = `webhook_dedup:shopee:${eventId}`;

    const alreadyProcessed = await this.redis.exists(dedupKey);
    if (alreadyProcessed) {
      this.logger.log({
        message: 'Shopee webhook duplicate — skipped',
        module: 'ShopeeWebhookService',
        marketplace: 'SHOPEE',
        eventId,
        code: notification.code,
        shopId: notification.shop_id,
      });
      return;
    }

    // Mark as seen before enqueuing to handle concurrent duplicate deliveries.
    await this.redis.setWithTTL(dedupKey, '1', WEBHOOK_DEDUP_TTL_SECONDS);

    // ── Step 3 — Enqueue async sync job ──────────────────────────────────────
    // We enqueue by shop_id (the Shopee-equivalent of user/tenant identifier).
    // The SyncProcessor will resolve the tenantId from the MarketplaceConnection
    // record where externalAccountId = shop_id.
    const shopIdStr = String(notification.shop_id);

    await this.queue.enqueueSync(shopIdStr, 'SHOPEE');

    this.logger.log({
      message: 'Shopee webhook accepted — sync job enqueued',
      module: 'ShopeeWebhookService',
      marketplace: 'SHOPEE',
      eventId,
      code: notification.code,
      shopId: notification.shop_id,
      orderSn,
    });
  }

  // ── Private helpers ─────────────────────────────────────────────────────────

  /**
   * Compute HMAC-SHA256 of the stringified payload using the partner_key and
   * compare it with the provided signature using a constant-time equality check
   * to prevent timing attacks.
   *
   * Shopee signs push notifications as:
   *   HMAC-SHA256(key=SHOPEE_PARTNER_KEY, msg=JSON.stringify(payload))
   *
   * @throws {Error} When the computed digest does not match the provided signature.
   */
  private verifySignature(payload: unknown, signature: string): void {
    const secret = this.config.get('SHOPEE_WEBHOOK_SECRET', { infer: true });
    const body = JSON.stringify(payload);
    const computed = createHmac('sha256', secret).update(body).digest('hex');

    // Both buffers must have the same byte length for timingSafeEqual.
    // Length mismatch means the signature is unambiguously invalid but we
    // must avoid throwing before the constant-time path to prevent length
    // leaking as a timing side-channel.
    const computedBuffer = Buffer.from(computed, 'hex');
    const signatureBuffer = Buffer.from(
      signature.length === computed.length ? signature : computed,
      'hex',
    );

    const isValid =
      signature.length === computed.length &&
      timingSafeEqual(computedBuffer, signatureBuffer);

    if (!isValid) {
      this.logger.warn({
        message: 'Shopee webhook signature verification failed',
        module: 'ShopeeWebhookService',
        marketplace: 'SHOPEE',
      });
      throw new Error(
        'Shopee webhook rejected: HMAC-SHA256 signature mismatch',
      );
    }
  }

  /**
   * Assert the raw payload conforms to the expected Shopee push notification
   * shape and return it as a typed object. Throws descriptively on unexpected
   * shapes so upstream callers can return HTTP 400 rather than silently enqueuing
   * garbage.
   *
   * @throws {Error} When required fields (`code`, `timestamp`, `shop_id`) are absent.
   */
  private parsePayload(payload: unknown): ShopeeWebhookPayload {
    if (typeof payload !== 'object' || payload === null) {
      throw new Error(
        'Shopee webhook rejected: payload must be a non-null object',
      );
    }

    const raw = payload as Record<string, unknown>;

    if (typeof raw['code'] !== 'number') {
      throw new Error(
        'Shopee webhook rejected: missing or invalid field "code"',
      );
    }

    if (typeof raw['timestamp'] !== 'number') {
      throw new Error(
        'Shopee webhook rejected: missing or invalid field "timestamp"',
      );
    }

    if (typeof raw['shop_id'] !== 'number') {
      throw new Error(
        'Shopee webhook rejected: missing or invalid field "shop_id"',
      );
    }

    return raw as unknown as ShopeeWebhookPayload;
  }
}
