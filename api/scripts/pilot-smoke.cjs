// Disposable infrastructure only. Provider HTTP is simulated; PostgreSQL/Redis/BullMQ are real.
const assert = require('node:assert/strict');
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://pilot@127.0.0.1:55433/postgres';
process.env.DATABASE_POOL_URL = process.env.DATABASE_URL;
process.env.REDIS_URL = 'redis://127.0.0.1:56379/1';
process.env.ML_APP_ID = '12345';
process.env.ML_CLIENT_SECRET = 'pilot-fixture-secret';
process.env.ML_REDIRECT_URI = 'https://pilot.example/api/v1/marketplace/mercadolivre/callback';
process.env.FRONTEND_URL = 'https://pilot.example';
process.env.JWT_SECRET = 'pilot-only-access-secret-at-least-32-characters';
process.env.JWT_REFRESH_SECRET = 'pilot-only-refresh-secret-at-least-32-characters';
process.env.AES_ENCRYPTION_KEY = '1'.repeat(64);
const { NestFactory } = require('@nestjs/core');
const { FastifyAdapter } = require('@nestjs/platform-fastify');
const { AppModule } = require('../dist/src/app.module');
const { PrismaService } = require('../dist/src/modules/prisma/prisma.service');
const { QueueService } = require('../dist/src/modules/queue/queue.service');
let orderResults = [], providerFailure = false;
const originalFetch = global.fetch;
global.fetch = async (input) => {
  const url = new URL(String(input));
  if (url.origin !== 'https://api.mercadolibre.com') throw new Error('Unexpected network access');
  if (url.pathname === '/oauth/token') return Response.json({ access_token: 'pilot-access', refresh_token: 'pilot-refresh', expires_in: 21600, user_id: 123, token_type: 'bearer' });
  if (url.pathname === '/users/me') return Response.json({ id: 123, nickname: 'PILOT_SELLER' });
  if (url.pathname === '/orders/search') {
    assert.equal(url.searchParams.get('seller'), '123');
    assert.ok(url.searchParams.has('order.date_last_updated.from'));
    if (providerFailure) return new Response('temporary failure', { status: 500 });
    return Response.json({ results: orderResults, paging: { total: orderResults.length, limit: 50, offset: 0 } });
  }
  throw new Error(`Unexpected provider path: ${url.pathname}`);
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
(async () => {
  const app = await NestFactory.create(AppModule, new FastifyAdapter(), { logger: false });
  try {
    await app.register(require('@fastify/cookie'));
    app.setGlobalPrefix('api/v1');
    await app.init();
    const http = app.getHttpAdapter().getInstance(); await http.ready();
    const prisma = app.get(PrismaService);
    const request = async (method, path, token, payload, cookie) => {
      const result = await http.inject({ method, url: `/api/v1/${path}`, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(cookie ? { cookie } : {}) }, ...(payload ? { payload } : {}) });
      return result;
    };
    const signup = await request('POST', 'auth/register', null, { email: `pilot-${Date.now()}@example.test`, password: 'Pilot-password-123!', tenantName: 'Pilot smoke', lgpdConsent: true });
    assert.equal(signup.statusCode, 201, signup.body);
    const { accessToken, user } = signup.json().data;
    const unauthorized = await request('POST', 'marketplace/mercadolivre/authorize');
    assert.equal(unauthorized.statusCode, 401);
    const authorization = await request('POST', 'marketplace/mercadolivre/authorize', accessToken, {});
    assert.equal(authorization.statusCode, 201, authorization.body);
    const state = new URL(authorization.json().data.authorizationUrl).searchParams.get('state');
    const cookie = authorization.cookies.find((item) => item.name === 'ml_oauth_browser');
    assert.equal(cookie.secure, true); assert.equal(cookie.httpOnly, true);
    const callbackPath = `marketplace/mercadolivre/callback?state=${encodeURIComponent(state)}&code=fixture-code`;
    const wrong = await request('GET', callbackPath, null, null, 'ml_oauth_browser=other-browser');
    assert.ok(wrong.headers.location.includes('authorization_failed'));
    const callback = await request('GET', callbackPath, null, null, `${cookie.name}=${cookie.value}`);
    assert.equal(callback.headers.location, 'https://pilot.example/connections?ml=connected');
    const replay = await request('GET', callbackPath, null, null, `${cookie.name}=${cookie.value}`);
    assert.ok(replay.headers.location.includes('authorization_failed'));
    let connection;
    const waitFor = async (predicate) => {
      for (let i = 0; i < 150; i++) {
        connection = await prisma.marketplaceConnection.findFirst({ where: { tenantId: user.tenantId } });
        if (predicate(connection)) return;
        await sleep(100);
      }
      throw new Error('Worker did not reach expected state');
    };
    await waitFor((c) => c?.syncStatus === 'SUCCEEDED');
    assert.equal(connection.recordsSynced, 0);
    assert.equal(connection.externalAccountId, '123');
    assert.notEqual(connection.accessToken, 'pilot-access');
    const list = await request('GET', 'marketplace/connections', accessToken);
    assert.ok(!list.body.includes('pilot-access')); assert.ok(!list.body.includes('refreshToken'));
    const otherTenant = await prisma.tenant.create({ data: { name: 'Other tenant' } });
    const assistant = await prisma.user.create({ data: { email: `assistant-${Date.now()}@example.test`, passwordHash: 'unused', role: 'ASSISTANT', tenantId: user.tenantId } });
    const { JwtService } = require('@nestjs/jwt');
    const jwt = new JwtService({ secret: process.env.JWT_SECRET });
    const assistantToken = jwt.sign({ sub: assistant.id }, { expiresIn: '15m' });
    assert.equal((await request('POST', 'marketplace/mercadolivre/authorize', assistantToken, {})).statusCode, 403);
    const otherUser = await prisma.user.create({ data: { email: `other-${Date.now()}@example.test`, passwordHash: 'unused', role: 'OWNER', tenantId: otherTenant.id } });
    const otherToken = jwt.sign({ sub: otherUser.id }, { expiresIn: '15m' });
    assert.equal((await request('POST', `marketplace/mercadolivre/connections/${connection.id}/sync`, otherToken, {})).statusCode, 404);
    orderResults = [{ id: 991234, seller: { id: 123 }, status: 'paid', total_amount: 123.45, currency_id: 'BRL', date_created: new Date().toISOString(), order_items: [{ item: { id: 'MLB-PILOT', title: 'Fixture order' }, unit_price: 123.45, sale_fee: 12.34, quantity: 1 }] }];
    for (let i = 0; i < 2; i++) {
      const before = connection.lastSyncAt.getTime();
      const sync = await request('POST', `marketplace/mercadolivre/connections/${connection.id}/sync`, accessToken, {});
      assert.equal(sync.statusCode, 202, sync.body);
      await waitFor((c) => c.syncStatus === 'SUCCEEDED' && c.lastSyncAt.getTime() > before);
    }
    assert.equal(await prisma.order.count({ where: { tenantId: user.tenantId } }), 1);
    const orders = await request('GET', 'orders', accessToken);
    assert.equal(orders.statusCode, 200); assert.equal(orders.json().data[0].totalAmountCents, 12345);
    const checkpoint = connection.lastSyncAt.getTime(); providerFailure = true;
    await request('POST', `marketplace/mercadolivre/connections/${connection.id}/sync`, accessToken, {});
    await waitFor((c) => c.syncStatus === 'FAILED');
    assert.equal(connection.lastSyncAt.getTime(), checkpoint);
    providerFailure = false;
    const disconnected = await request('DELETE', `marketplace/mercadolivre/connections/${connection.id}`, accessToken);
    assert.equal(disconnected.statusCode, 200, disconnected.body);
    assert.equal((await request('GET', 'marketplace/connections', accessToken)).json().data.length, 0);
    await app.get(QueueService).enqueueSync(user.tenantId, 'MERCADO_LIVRE', connection.id, '123');
    await sleep(300);
    assert.equal((await prisma.marketplaceConnection.findUnique({ where: { id: connection.id } })).lastSyncAt.getTime(), checkpoint);
    const refreshCookie = signup.cookies.find((item) => item.name === 'refresh_token');
    const rotated = await request('POST', 'auth/refresh', null, {}, `refresh_token=${refreshCookie.value}`);
    assert.equal(rotated.statusCode, 200, rotated.body);
    assert.notEqual(rotated.cookies.find((item) => item.name === 'refresh_token').value, refreshCookie.value);
    assert.equal((await request('POST', 'auth/refresh', null, {}, `refresh_token=${refreshCookie.value}`)).statusCode, 401);
    console.log('PASS: real PostgreSQL + Redis + HTTP guards + OAuth state/PKCE + BullMQ worker + empty/import/idempotency/failure/disconnect + refresh rotation. Provider responses simulated.');
  } finally { global.fetch = originalFetch; await app.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
