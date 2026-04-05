---
name: Marketplace webhook signature patterns and API quirks
description: How each marketplace signs webhook notifications, API auth patterns, and field quirks for StockBoard adapters
type: reference
---

## Mercado Livre Webhook Signatures

- Algorithm: HMAC-SHA256 over the raw `JSON.stringify(payload)` body.
- Secret: `ML_WEBHOOK_SECRET` env var (validated at startup via zod schema).
- Header: `x-signature` carries the hex digest.
- Comparison: must use `timingSafeEqual` from `crypto` to prevent timing attacks.
- Length-mismatch shortcut: check `signature.length === computed.length` before `timingSafeEqual`; feed a same-length dummy buffer when lengths differ so the constant-time path always runs.

## ML Webhook Deduplication

- Redis key pattern: `webhook_dedup:ml:${notification.id}` (notification ID is a `number` in the payload).
- TTL: 86400 seconds (24 h) — matches `WEBHOOK_DEDUP_TTL_SECONDS` constant.
- Mark key as seen BEFORE enqueuing to handle concurrent duplicate deliveries safely.

## ML Webhook Payload Required Fields

`id` (number), `topic` (string), `resource` (string), `user_id` (number), `application_id` (number), `sent` (ISO string), `attempts` (number), `received` (ISO string).

Validation throws a descriptive `Error` for missing/wrong-typed required fields (`id`, `topic`, `user_id`) so the controller can return HTTP 400.

---

## Shopee API Authentication (Every Request)

Shopee requires a per-request HMAC-SHA256 signature on all API calls, not just webhooks.

Signature formula: `HMAC-SHA256(key=SHOPEE_PARTNER_KEY, msg="{partner_id}{path}{timestamp}")`

Required query params on every call: `partner_id`, `timestamp`, `sign`, `access_token`, `shop_id`.

Path must include the leading slash (e.g. `/api/v2/order/get_order_list`).

The `getPartnerId()` and `generateSignature(path, timestamp)` methods on `ShopeeAuthService` are the single source of truth — sub-services must call those methods rather than accessing `ConfigService` directly.

## Shopee OAuth Flow

- Uses shop-level auth (not user-level): `partner_id`, `partner_key`, `shop_id` — different from ML's `client_id/client_secret`.
- Auth code exchange endpoint: `POST /api/v2/auth/token/get`
- Refresh endpoint: `POST /api/v2/auth/access_token/get`
- Token response field is `expire_in` (not `expires_in` like ML).
- `shop_id` is stored in `MarketplaceConnection.externalAccountId` (as string) — required for token refresh and every API call.
- Token refresh schedule: 4 hours (ADR-005, preemptive at 5 min before expiry).

## Shopee Orders API

- List API: `GET /api/v2/order/get_order_list` — cursor-based pagination (`cursor` param, `more` bool in response).
- Detail API: `GET /api/v2/order/get_order_detail` — batch up to 50 `order_sn` as comma-separated string.
- `create_time` field is Unix seconds (multiply by 1000 for JS Date).
- Monetary values (`total_amount`, `actual_shipping_fee`) are already in smallest currency unit (centavos for BRL) — no multiplication needed.
- Per-item commission fee is NOT available in order detail — it is only in escrow data. `feeCents` is 0 in order items (never fabricate).
- Status map: `READY_TO_SHIP` → PAID, `PROCESSED` → PAID, `SHIPPED` → SHIPPED, `COMPLETED` → DELIVERED, `CANCELLED/IN_CANCEL/TO_RETURN` → CANCELLED, `UNPAID` → PENDING.

## Shopee Financials (Escrow Model)

- Shopee uses escrow: payment is held until order reaches COMPLETED status.
- Escrow API: `GET /api/v2/payment/get_escrow_detail?order_sn=...`
- Only fetch escrow for COMPLETED orders — other statuses return no escrow data.
- Fee fields on `order_income` object: `commission_fee`, `service_fee`, `actual_shipping_fee`, `shopee_shipping_rebate`, `transaction_fee` — each mapped individually (no array).
- `paidAt` is null — Shopee escrow detail does not expose a payment timestamp. Never fabricate.
- Payment `externalId` = `orderSn` (Shopee has no separate payment ID in escrow).

## Shopee Webhook Deduplication

- Shopee has no global notification ID — compose dedup key from: `{shop_id}:{code}:{timestamp}:{ordersn}`.
- Redis key pattern: `webhook_dedup:shopee:${shopId}:${code}:${timestamp}:${orderSn}`.
- TTL: 86400 seconds (24 h).
- Payload required fields: `code` (number), `timestamp` (number), `shop_id` (number).
- Signature verification: `HMAC-SHA256(key=SHOPEE_WEBHOOK_SECRET, msg=JSON.stringify(payload))`.
- `enqueueSync` called with `String(shop_id)` — SyncProcessor must resolve tenantId from `MarketplaceConnection.externalAccountId`.
