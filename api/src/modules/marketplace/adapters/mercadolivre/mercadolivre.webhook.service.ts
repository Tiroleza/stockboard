import { createHmac, timingSafeEqual } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Env } from '../../../../config/env.validation';
import { RedisService } from '../../../redis/redis.service';
import { QueueService } from '../../../queue/queue.service';

/**
 * Handles Mercado Livre webhook ingestion following a strict three-step pipeline:
 *   1. HMAC-SHA256 signature validation (timing-safe comparison).
 *   2. Event deduplication via Redis (idempotent processing — ADR-005).
 *   3. Async enqueue to BullMQ sync queue — payload is NEVER processed inline.
 *
 * ADR-005: webhook endpoint must only validate + enqueue, returning as fast as
 * possible. No business logic may be executed inside this service.
 * ADR-012: invalid signatures throw immediately; no silent acceptance.
 */

/** Time-to-live for the Redis deduplication key — 24 hours. */
const WEBHOOK_DEDUP_TTL_SECONDS = 86400;

interface MlWebhookPayload {
  id: number;           // notification ID — used as deduplication key
  topic: string;        // 'orders_v2' | 'payments' | 'items' | etc.
  resource: string;     // e.g. '/orders/123456'
  user_id: number;      // ML seller user ID — used to scope the sync job
  application_id: number;
  sent: string;         // ISO 8601 date
  attempts: number;
  received: string;     // ISO 8601 date
}

@Injectable()
export class MercadoLivreWebhookService {
  private readonly logger = new Logger(MercadoLivreWebhookService.name);

  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly redis: RedisService,
    private readonly queue: QueueService,
  ) {}

  // ── Public API ──────────────────────────────────────────────────────────────

  /**
   * Validate the ML webhook notification and enqueue a sync job asynchronously.
   *
   * Implements MarketplaceAdapter#handleWebhook.
   *
   * @param payload   Raw JSON body received from Mercado Livre's notification service.
   * @param signature HMAC-SHA256 hex digest sent by ML in the `x-signature` header.
   * @throws {Error}  If the HMAC signature is invalid — never silently accepted (ADR-005).
   */
  async handleWebhook(payload: unknown, signature: string): Promise<void> {
    // ── Step 1 — Validate HMAC signature ──────────────────────────────────────
    this.verifySignature(payload, signature);

    // ── Step 2 — Parse payload and deduplicate ────────────────────────────────
    const notification = this.parsePayload(payload);
    const eventId = String(notification.id);
    const dedupKey = `webhook_dedup:ml:${eventId}`;

    const alreadyProcessed = await this.redis.exists(dedupKey);
    if (alreadyProcessed) {
      this.logger.log({
        message: 'Mercado Livre webhook duplicate — skipped',
        module: 'MercadoLivreWebhookService',
        marketplace: 'MERCADO_LIVRE',
        eventId,
        topic: notification.topic,
      });
      return;
    }

    // Mark as seen before enqueuing to handle concurrent duplicate deliveries.
    await this.redis.setWithTTL(dedupKey, '1', WEBHOOK_DEDUP_TTL_SECONDS);

    // ── Step 3 — Enqueue async sync job ──────────────────────────────────────
    const userId = String(notification.user_id);

    await this.queue.enqueueSync(userId, 'MERCADO_LIVRE');

    this.logger.log({
      message: 'Mercado Livre webhook accepted — sync job enqueued',
      module: 'MercadoLivreWebhookService',
      marketplace: 'MERCADO_LIVRE',
      eventId,
      topic: notification.topic,
      resource: notification.resource,
      mlUserId: userId,
    });
  }

  // ── Private helpers ─────────────────────────────────────────────────────────

  /**
   * Compute HMAC-SHA256 of the stringified payload and compare it with the
   * provided signature using a constant-time equality check to prevent timing
   * attacks.
   *
   * @throws {Error} When the computed digest does not match the provided signature.
   */
  private verifySignature(payload: unknown, signature: string): void {
    const secret = this.config.get('ML_WEBHOOK_SECRET', { infer: true });
    const body = JSON.stringify(payload);
    const computed = createHmac('sha256', secret).update(body).digest('hex');

    // Both buffers must have the same byte length for timingSafeEqual.
    // If they differ in length the signature is unambiguously invalid, but we
    // must avoid throwing before the constant-time path to prevent length
    // leaking as a timing side-channel.
    const computedBuffer = Buffer.from(computed, 'hex');
    const signatureBuffer = Buffer.from(
      signature.length === computed.length ? signature : computed, // same length, always fails equal check below when mismatched
      'hex',
    );

    const isValid =
      signature.length === computed.length &&
      timingSafeEqual(computedBuffer, signatureBuffer);

    if (!isValid) {
      this.logger.warn({
        message: 'Mercado Livre webhook signature verification failed',
        module: 'MercadoLivreWebhookService',
        marketplace: 'MERCADO_LIVRE',
      });
      throw new Error(
        'Mercado Livre webhook rejected: HMAC-SHA256 signature mismatch',
      );
    }
  }

  /**
   * Assert the raw payload conforms to the expected ML notification shape and
   * return it as a typed object. Throws descriptively on unexpected shapes so
   * upstream callers can return HTTP 400 rather than silently enqueuing garbage.
   *
   * @throws {Error} When required fields (`id`, `topic`, `user_id`) are absent.
   */
  private parsePayload(payload: unknown): MlWebhookPayload {
    if (typeof payload !== 'object' || payload === null) {
      throw new Error(
        'Mercado Livre webhook rejected: payload must be a non-null object',
      );
    }

    const raw = payload as Record<string, unknown>;

    if (typeof raw['id'] !== 'number') {
      throw new Error(
        'Mercado Livre webhook rejected: missing or invalid field "id"',
      );
    }

    if (typeof raw['topic'] !== 'string') {
      throw new Error(
        'Mercado Livre webhook rejected: missing or invalid field "topic"',
      );
    }

    if (typeof raw['user_id'] !== 'number') {
      throw new Error(
        'Mercado Livre webhook rejected: missing or invalid field "user_id"',
      );
    }

    return raw as unknown as MlWebhookPayload;
  }
}
