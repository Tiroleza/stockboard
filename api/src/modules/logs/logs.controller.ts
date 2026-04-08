import { Controller, Get, UseGuards, Logger } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { randomUUID } from 'crypto';
import { UAParser } from 'ua-parser-js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

interface JwtUser {
  id: string;
  tenantId: string;
  role: string;
}

interface GeoResult {
  city: string | null;
  region: string | null;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  userId: string | null;
  location: string | null;
  browser: string | null;
  device: string | null;
  timestamp: string;
}

const GEO_TTL = 86400; // 24h cache per IP
const GEO_CACHE_PREFIX = 'geo:';

async function lookupGeo(ip: string, redis: RedisService, logger: Logger): Promise<GeoResult> {
  // Skip lookup for local/private IPs
  if (!ip || ip === 'unknown' || ip.startsWith('127.') || ip.startsWith('::1') || ip.startsWith('192.168.') || ip.startsWith('10.')) {
    return { city: 'Local', region: null };
  }

  const cacheKey = `${GEO_CACHE_PREFIX}${ip}`;

  try {
    const cached = await redis['client'].get(cacheKey);
    if (cached) return JSON.parse(cached) as GeoResult;
  } catch {}

  try {
    const res = await fetch(`http://ip-api.com/json/${ip}?fields=city,regionName,status&lang=pt-BR`);
    const json = await res.json() as { status: string; city?: string; regionName?: string };

    const result: GeoResult = json.status === 'success'
      ? { city: json.city ?? null, region: json.regionName ?? null }
      : { city: null, region: null };

    try {
      await redis['client'].set(cacheKey, JSON.stringify(result), 'EX', GEO_TTL);
    } catch {}

    return result;
  } catch (err) {
    logger.warn({ message: 'IP geo lookup failed', ip, error: String(err), module: 'LogsController' });
    return { city: null, region: null };
  }
}

function formatLocation(geo: GeoResult): string | null {
  if (!geo.city) return null;
  return geo.region ? `${geo.city}, ${geo.region}` : geo.city;
}

function parseUserAgent(ua: string | null | undefined): { browser: string | null; device: string | null } {
  if (!ua) return { browser: null, device: null };
  const parser = new UAParser(ua);
  const browser = parser.getBrowser();
  const os = parser.getOS();
  const device = parser.getDevice();

  const browserStr = browser.name ? `${browser.name}` : null;
  const deviceStr = device.type === 'mobile' || device.type === 'tablet'
    ? `${device.vendor ?? ''} ${device.model ?? ''}`.trim() || 'Mobile'
    : os.name ?? null;

  return { browser: browserStr, device: deviceStr };
}

@ApiTags('Logs')
@ApiBearerAuth()
@Controller('logs')
@UseGuards(JwtAuthGuard)
export class LogsController {
  private readonly logger = new Logger(LogsController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /**
   * GET /api/v1/logs
   *
   * Returns the 20 most recent audit log entries for the tenant.
   * IPs are resolved to city/region via ip-api.com (Redis-cached 24h).
   * User-Agent is parsed locally via ua-parser-js — no external call.
   */
  @Get()
  async getLogs(
    @CurrentUser() user: JwtUser,
  ): Promise<{ data: { recentAuditLogs: AuditLogEntry[] }; meta: { requestId: string; timestamp: string } }> {
    const isOwner = user.role === 'OWNER';

    const entries = await this.prisma.auditLog.findMany({
      where: {
        tenantId: user.tenantId,
        ...(isOwner ? {} : { userId: user.id }),
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    // Deduplicate IPs for parallel geo lookups
    const uniqueIps = [...new Set(entries.map((e) => e.ip).filter(Boolean))] as string[];
    const geoMap = new Map<string, GeoResult>();

    await Promise.all(
      uniqueIps.map(async (ip) => {
        const geo = await lookupGeo(ip, this.redis, this.logger);
        geoMap.set(ip, geo);
      }),
    );

    const recentAuditLogs: AuditLogEntry[] = entries.map((e) => {
      const geo = e.ip ? geoMap.get(e.ip) : null;
      const meta = e.metadata as Record<string, string> | null;
      const { browser, device } = parseUserAgent(meta?.userAgent);

      return {
        id: e.id,
        action: e.action,
        userId: e.userId ?? null,
        location: geo ? formatLocation(geo) : null,
        browser,
        device,
        timestamp: e.createdAt.toISOString(),
      };
    });

    return {
      data: { recentAuditLogs },
      meta: {
        requestId: randomUUID(),
        timestamp: new Date().toISOString(),
      },
    };
  }
}
