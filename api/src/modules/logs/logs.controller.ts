import { Controller, Get, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { LogsService } from './logs.service';

interface AuthenticatedUser {
  tenantId: string;
  role: UserRole;
}

/**
 * Exposes aggregated operational state (sync status, circuit breakers, audit
 * logs) to OWNER-role users only.
 *
 * ADR-011: this endpoint is the single view for observability data — it does
 * NOT expose raw stack traces, database credentials, or internal service names.
 * ADR-007: restricted to OWNER role via RolesGuard — Assistants have no access.
 */
@Controller('logs')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.OWNER)
export class LogsController {
  constructor(private readonly logsService: LogsService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  async getOperationalStatus(
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.logsService.getOperationalStatus(user.tenantId);
    return { data };
  }
}
