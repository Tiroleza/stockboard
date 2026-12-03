import { createHash } from 'crypto';
import { MercadoLivreConnectionController } from './mercadolivre.connection.controller';

function setup() {
  const values: Record<string, string> = { ML_APP_ID: '12345', ML_CLIENT_SECRET: 'secret', ML_REDIRECT_URI: 'https://pilot.example/api/v1/marketplace/mercadolivre/callback', FRONTEND_URL: 'https://pilot.example' };
  const store = new Map<string, string>();
  const client = { set: jest.fn(async (key, value) => { store.set(key, value); }), eval: jest.fn(async (_script, _count, key, browserHash) => {
    const raw = store.get(key); if (!raw || JSON.parse(raw).browser !== browserHash) return null;
    store.delete(key); return raw;
  }) };
  const redis = { getClient: () => client, requireReady: jest.fn(), withLock: async (_key: string, fn: () => Promise<unknown>) => fn() };
  const prisma = { user: { findFirst: jest.fn().mockResolvedValue({ id: 'owner' }) }, marketplaceConnection: { findFirst: jest.fn().mockResolvedValue(null) } };
  const queue = { isConfigured: () => true, enqueueSync: jest.fn().mockResolvedValue('job-1') };
  const auth = { connect: jest.fn().mockResolvedValue({ id: 'conn', tenantId: 'tenant-a', marketplace: 'MERCADO_LIVRE', externalAccountId: '123' }) };
  const controller = new MercadoLivreConnectionController({ get: (key: string) => values[key] } as any, prisma as any, redis as any, queue as any, auth as any);
  const response: any = { setCookie: jest.fn(), clearCookie: jest.fn(), header: jest.fn().mockReturnThis(), redirect: jest.fn() };
  return { controller, response, auth, queue, prisma, store, values };
}

describe('ML authorization browser binding', () => {
  async function start(s: ReturnType<typeof setup>) {
    const result = await s.controller.authorize({ id: 'owner', tenantId: 'tenant-a', role: 'OWNER' }, s.response, {});
    const url = new URL(result.data.authorizationUrl);
    const request = { cookies: { ml_oauth_browser: s.response.setCookie.mock.calls[0][1] } } as any;
    return { url, request, query: { state: url.searchParams.get('state')!, code: 'code' } };
  }
  it('uses S256 and only the registered redirect; validates and consumes state once', async () => {
    const s = setup(); const { url, request, query } = await start(s);
    const attempt = JSON.parse([...s.store.values()][0]);
    expect(url.searchParams.get('code_challenge')).toBe(createHash('sha256').update(attempt.verifier).digest('base64url'));
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('redirect_uri')).toBe(s.values.ML_REDIRECT_URI);
    await s.controller.callback(query, request, s.response);
    expect(s.auth.connect).toHaveBeenCalledWith('tenant-a', 'code', s.values.ML_REDIRECT_URI, attempt.verifier);
    await s.controller.callback(query, request, s.response);
    expect(s.auth.connect).toHaveBeenCalledTimes(1);
    expect(s.response.redirect).toHaveBeenLastCalledWith('https://pilot.example/connections?ml=authorization_failed');
  });
  it('rejects a different browser without consuming the original attempt', async () => {
    const s = setup(); const { request, query } = await start(s);
    await s.controller.callback(query, { cookies: { ml_oauth_browser: 'wrong-browser' } } as any, s.response);
    expect(s.auth.connect).not.toHaveBeenCalled();
    await s.controller.callback(query, request, s.response);
    expect(s.auth.connect).toHaveBeenCalledTimes(1);
  });
  it('rejects expired state and cancelled or deactivated users without token exchange', async () => {
    const s = setup(); const { request, query } = await start(s);
    s.store.clear(); await s.controller.callback(query, request, s.response);
    expect(s.auth.connect).not.toHaveBeenCalled();
    const t = await start(s); s.prisma.user.findFirst.mockResolvedValue(null);
    await s.controller.callback(t.query, t.request, s.response);
    expect(s.auth.connect).not.toHaveBeenCalled();
  });
  it('preserves successful authorization if the first enqueue fails', async () => {
    const s = setup(); const { request, query } = await start(s);
    s.queue.enqueueSync.mockRejectedValue(new Error('offline'));
    await s.controller.callback(query, request, s.response);
    expect(s.response.redirect).toHaveBeenLastCalledWith('https://pilot.example/connections?ml=connected_sync_pending');
  });
  it('rejects manual sync for a connection outside the authenticated tenant', async () => {
    const s = setup();
    await expect(s.controller.sync({ id: 'owner', tenantId: 'other', role: 'OWNER' }, 'conn')).rejects.toThrow('Conexão não encontrada');
    expect(s.queue.enqueueSync).not.toHaveBeenCalled();
  });
  it('does not issue authorization URLs for placeholder credentials', async () => {
    const s = setup(); s.values.ML_APP_ID = 'dev-placeholder';
    await expect(start(s)).rejects.toThrow('Cadastre a aplicação');
  });
});
