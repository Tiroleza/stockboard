import { Controller, Get, Post, Delete, Param, Query, Req, Res, UseGuards, HttpCode, BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'crypto';
import { FastifyReply, FastifyRequest } from 'fastify';
import { JwtAuthGuard } from '../../../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../../../common/decorators/current-user.decorator';
import { PrismaService } from '../../../prisma/prisma.service';
import { RedisService } from '../../../redis/redis.service';
import { QueueService } from '../../../queue/queue.service';
import { MercadoLivreAuthService } from './mercadolivre.auth.service';

type User = { id: string; tenantId: string; role: string };
const hash = (s: string) => createHash('sha256').update(s).digest('base64url');

@Controller('marketplace/mercadolivre')
export class MercadoLivreConnectionController {
  constructor(private readonly config: ConfigService, private readonly prisma: PrismaService,
    private readonly redis: RedisService, private readonly queue: QueueService,
    private readonly auth: MercadoLivreAuthService) {}

  @Get('configuration')
  @UseGuards(JwtAuthGuard)
  configuration() {
    return { data: { configured: this.configured(), queueConfigured: this.queue.isConfigured(), initialImportDays: 30 } };
  }

  private configured() {
    return /^\d+$/.test(this.config.get<string>('ML_APP_ID') ?? '')
      && Boolean(this.config.get<string>('ML_CLIENT_SECRET'))
      && /^https:\/\//.test(this.config.get<string>('ML_REDIRECT_URI') ?? '')
      && /^https:\/\//.test(this.config.get<string>('FRONTEND_URL') ?? '');
  }

  private owner(user: User) { if (user.role !== 'OWNER') throw new ForbiddenException(); }

  @Post('authorize')
  @UseGuards(JwtAuthGuard)
  async authorize(@CurrentUser() user: User, @Res({ passthrough: true }) reply: FastifyReply, @Req() _request: unknown) {
    this.owner(user);
    if (!this.configured()) throw new BadRequestException('Cadastre a aplicação e os endereços HTTPS de retorno');
    const tenant = await this.prisma.tenant?.findUnique({ where: { id: user.tenantId } });
    if (tenant?.isDemo) throw new BadRequestException('A empresa de demonstração não autoriza contas reais');
    if (!this.queue.isConfigured()) throw new BadRequestException('Configure a fila de sincronização');
    await this.redis.requireReady();
    const state = randomBytes(32).toString('base64url');
    const browser = randomBytes(32).toString('base64url');
    const verifier = randomBytes(48).toString('base64url');
    await this.redis.getClient().set(`ml-oauth:${state}`, JSON.stringify({ ...user, browser: hash(browser), verifier }), 'EX', 600);
    reply.setCookie('ml_oauth_browser', browser, { httpOnly: true, secure: true, sameSite: 'lax', path: '/api/v1/marketplace/mercadolivre', maxAge: 600 });
    const url = new URL('https://auth.mercadolivre.com.br/authorization');
    url.search = new URLSearchParams({ response_type: 'code', client_id: this.config.get('ML_APP_ID')!, redirect_uri: this.config.get('ML_REDIRECT_URI')!, state, code_challenge: hash(verifier), code_challenge_method: 'S256' }).toString();
    return { data: { authorizationUrl: url.toString() } };
  }

  @Get('callback')
  async callback(@Query() query: { state?: string; code?: string }, @Req() req: FastifyRequest, @Res() reply: FastifyReply) {
    const frontend = this.config.get<string>('FRONTEND_URL');
    if (!frontend || !/^https:\/\//.test(frontend)) throw new BadRequestException('Endereço de retorno não configurado');
    let result = 'authorization_failed';
    try {
      const browser = req.cookies?.ml_oauth_browser;
      if (!query.state || !query.code || !browser) throw new Error('Invalid callback');
      const raw = await this.redis.getClient().eval("local v=redis.call('get',KEYS[1]); if not v then return nil end; local d=cjson.decode(v); if d.browser~=ARGV[1] then return nil end; redis.call('del',KEYS[1]); return v", 1, `ml-oauth:${query.state}`, hash(browser));
      if (typeof raw !== 'string') throw new Error('Expired state');
      const attempt = JSON.parse(raw) as User & { verifier: string };
      const user = await this.prisma.user.findFirst({ where: { id: attempt.id, tenantId: attempt.tenantId, role: 'OWNER', deletedAt: null, tenant: { deletedAt: null, isDemo: false } } });
      if (!user) throw new Error('Inactive owner');
      const connection = await this.auth.connect(attempt.tenantId, query.code, this.config.get('ML_REDIRECT_URI')!, attempt.verifier);
      result = 'connected_sync_pending';
      await this.queue.enqueueSync(attempt.tenantId, 'MERCADO_LIVRE', connection.id, connection.externalAccountId ?? undefined);
      result = 'connected';
    } catch { /* Provider errors and credentials never appear in the redirect. */ }
    reply.clearCookie('ml_oauth_browser', { path: '/api/v1/marketplace/mercadolivre' });
    reply.header('Cache-Control', 'no-store');
    return reply.redirect(`${frontend.replace(/\/$/, '')}/connections?ml=${result}`);
  }

  @Post('connections/:id/sync')
  @HttpCode(202)
  @UseGuards(JwtAuthGuard)
  async sync(@CurrentUser() user: User, @Param('id') id: string) {
    this.owner(user);
    const connection = await this.prisma.marketplaceConnection.findFirst({ where: { id, tenantId: user.tenantId, marketplace: 'MERCADO_LIVRE', deletedAt: null, isDemo: false } });
    if (!connection) throw new NotFoundException('Conexão não encontrada');
    if (connection.requiresReconnect) throw new BadRequestException('Reconecte sua conta');
    return { data: { jobId: await this.queue.enqueueSync(user.tenantId, 'MERCADO_LIVRE', id, connection.externalAccountId ?? undefined) } };
  }

  @Delete('connections/:id')
  @UseGuards(JwtAuthGuard)
  async disconnect(@CurrentUser() user: User, @Param('id') id: string) {
    this.owner(user);
    const connection = await this.prisma.marketplaceConnection.findFirst({ where: { id, tenantId: user.tenantId, marketplace: 'MERCADO_LIVRE', deletedAt: null, isDemo: false } });
    if (!connection) throw new NotFoundException('Conexão não encontrada');
    await this.redis.withLock(`connection-operation:${user.tenantId}:MERCADO_LIVRE`, () => this.auth.disconnect(user.tenantId));
    return { data: { disconnected: true } };
  }
}
