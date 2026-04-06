import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { randomUUID } from 'crypto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { MarketplaceService } from './marketplace.service';

interface AuthenticatedRequest {
  user: { id: string; tenantId: string; role: string };
}

@ApiTags('Marketplace')
@ApiBearerAuth()
@Controller('marketplace')
@UseGuards(JwtAuthGuard)
export class MarketplaceController {
  constructor(private readonly marketplaceService: MarketplaceService) {}

  @Get('connections')
  @ApiOperation({ summary: 'List active marketplace connections for the tenant' })
  async listConnections(@Request() req: AuthenticatedRequest) {
    const { tenantId } = req.user;
    const connections =
      await this.marketplaceService.findConnectionsByTenant(tenantId);

    return {
      data: connections,
      meta: {
        requestId: randomUUID(),
      },
    };
  }
}
