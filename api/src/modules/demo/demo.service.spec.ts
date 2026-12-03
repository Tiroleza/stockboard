import { DemoService } from './demo.service';

describe('Demo tenant isolation', () => {
  it('rejects official companies before opening a transaction or touching data', async () => {
    const prisma = { tenant: { findFirst: jest.fn().mockResolvedValue(null) }, $transaction: jest.fn() };
    const demo = new DemoService(prisma as never, {} as never);
    await expect(demo.sync('official-company', 'MERCADO_LIVRE')).rejects.toThrow('Empresa demonstrativa não encontrada');
    expect(prisma.tenant.findFirst).toHaveBeenCalledWith({ where: { id: 'official-company', isDemo: true, deletedAt: null } });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it('rejects unsupported channels', async () => {
    await expect(new DemoService({} as never, {} as never).sync('demo', 'AMAZON')).rejects.toThrow('Canal inválido');
  });
});
