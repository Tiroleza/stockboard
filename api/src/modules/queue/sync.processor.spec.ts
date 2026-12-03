import { SyncProcessor } from './sync.processor';

function setup() {
  const connection = { id: 'connection-a', tenantId: 'tenant-a', marketplace: 'MERCADO_LIVRE', externalAccountId: '123', lastSyncAt: new Date('2026-10-20T10:00:00Z') };
  const prisma = { marketplaceConnection: { findFirst: jest.fn().mockResolvedValue(connection), update: jest.fn().mockResolvedValue({}) } };
  const redis = { withLock: jest.fn(async (_key, run) => run(async () => undefined)), invalidateKpiCache: jest.fn(), setLastSyncAt: jest.fn() };
  const adapter = { fetchOrders: jest.fn().mockResolvedValue([]), fetchFinancials: jest.fn() };
  const processor = new SyncProcessor({} as any, prisma as any, redis as any, adapter as any, {} as any);
  const job = { data: { tenantId: 'tenant-a', marketplace: 'MERCADO_LIVRE', connectionId: 'connection-a', externalAccountId: '123' } };
  return { connection, prisma, redis, adapter, run: () => (processor as any).process(job) };
}

describe('ML sync checkpoint and isolation', () => {
  it('never sends demo connections to an official provider', async () => {
    const s = setup(); Object.assign(s.connection, { isDemo: true }); await s.run();
    expect(s.adapter.fetchOrders).not.toHaveBeenCalled();
    expect(s.adapter.fetchFinancials).not.toHaveBeenCalled();
  });
  it('treats an empty order query as success and does not invoke unvalidated financial APIs', async () => {
    const s = setup(); await s.run();
    expect(s.adapter.fetchFinancials).not.toHaveBeenCalled();
    expect(s.prisma.marketplaceConnection.update).toHaveBeenLastCalledWith(expect.objectContaining({ data: expect.objectContaining({ syncStatus: 'SUCCEEDED', recordsSynced: 0, lastSyncAt: expect.any(Date) }) }));
    expect(s.adapter.fetchOrders.mock.calls[0][1].getTime()).toBe(s.connection.lastSyncAt.getTime() - 300000);
  });
  it('never advances lastSyncAt when import fails', async () => {
    const s = setup(); s.adapter.fetchOrders.mockRejectedValue(new Error('provider secret response'));
    await expect(s.run()).rejects.toThrow('Falha na sincronização');
    expect(s.prisma.marketplaceConnection.update.mock.calls.some(([arg]) => arg.data.lastSyncAt)).toBe(false);
    expect(JSON.stringify(s.prisma.marketplaceConnection.update.mock.calls)).not.toContain('provider secret');
  });
  it('does not import a connection owned by a different seller than the job', async () => {
    const s = setup(); s.connection.externalAccountId = '456'; await s.run();
    expect(s.adapter.fetchOrders).not.toHaveBeenCalled();
  });
  it('does not import a disconnected connection', async () => {
    const s = setup(); s.prisma.marketplaceConnection.findFirst.mockResolvedValue(null); await s.run();
    expect(s.adapter.fetchOrders).not.toHaveBeenCalled();
  });
  it('does not claim success if the checkpoint cannot be persisted', async () => {
    const s = setup(); s.prisma.marketplaceConnection.update.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('database failed')).mockResolvedValueOnce({});
    await expect(s.run()).rejects.toThrow('Falha na sincronização');
  });
});
