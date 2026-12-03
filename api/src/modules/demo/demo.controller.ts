import { Controller, Get, Post, Param, UseGuards } from '@nestjs/common';
import { MarketplaceType } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { DemoService } from './demo.service';

@Controller('demo')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DemoController {
  constructor(private readonly demo: DemoService) {}
  @Get('status')
  status(@CurrentUser() user: { tenantId: string }) { return this.demo.status(user.tenantId); }
  @Post('sync/:marketplace')
  @Roles('OWNER')
  sync(@CurrentUser() user: { tenantId: string }, @Param('marketplace') marketplace: MarketplaceType) { return this.demo.sync(user.tenantId, marketplace); }
}
