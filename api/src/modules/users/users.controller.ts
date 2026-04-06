import {
  Controller,
  Get,
  Patch,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
  UseInterceptors,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { z } from 'zod';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuditLogInterceptor, AuditAction } from '../../common/interceptors';
import { UsersService } from './users.service';
import { updateNameSchema } from './dto/update-name.dto';
import { changePasswordSchema } from './dto/change-password.dto';
import { emailChangeRequestSchema } from './dto/email-change-request.dto';
import { emailChangeConfirmSchema } from './dto/email-change-confirm.dto';
import { inviteUserSchema } from './dto/invite-user.dto';

interface JwtUser {
  id: string;
  tenantId: string;
  role: string;
}

@Controller('users')
@UseGuards(JwtAuthGuard)
@UseInterceptors(AuditLogInterceptor)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @HttpCode(HttpStatus.OK)
  async getMe(@CurrentUser() user: JwtUser) {
    const data = await this.usersService.getMe(user.id, user.tenantId);
    return { data };
  }

  @Patch('me/name')
  @HttpCode(HttpStatus.OK)
  @AuditAction('SETTINGS_CHANGE')
  async updateName(@CurrentUser() user: JwtUser, @Body() body: unknown) {
    const parsed = updateNameSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten().fieldErrors);
    const data = await this.usersService.updateName(user.id, user.tenantId, parsed.data);
    return { data };
  }

  @Patch('me/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @AuditAction('PASSWORD_CHANGE')
  async changePassword(@CurrentUser() user: JwtUser, @Body() body: unknown) {
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten().fieldErrors);
    await this.usersService.changePassword(user.id, user.tenantId, parsed.data);
  }

  @Post('me/email-change-request')
  @HttpCode(HttpStatus.OK)
  @AuditAction('EMAIL_CHANGE_REQUEST')
  async requestEmailChange(@CurrentUser() user: JwtUser, @Body() body: unknown) {
    const parsed = emailChangeRequestSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten().fieldErrors);
    const data = await this.usersService.requestEmailChange(user.id, user.tenantId, parsed.data);
    return { data };
  }

  @Post('me/email-change-confirm')
  @HttpCode(HttpStatus.OK)
  @AuditAction('EMAIL_CHANGE_CONFIRM')
  async confirmEmailChange(@CurrentUser() user: JwtUser, @Body() body: unknown) {
    const parsed = emailChangeConfirmSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten().fieldErrors);
    const data = await this.usersService.confirmEmailChange(user.id, user.tenantId, parsed.data);
    return { data };
  }

  @Delete('me')
  @HttpCode(HttpStatus.OK)
  @AuditAction('ACCOUNT_DELETE')
  async hardDeleteMe(@CurrentUser() user: JwtUser) {
    await this.usersService.hardDeleteMe(user.id, user.tenantId, user.role);
    return { data: { message: 'Account permanently deleted' } };
  }

  // ── Organization endpoints (OWNER only) ─────────────────────────────────

  @Get()
  @UseGuards(RolesGuard)
  @Roles(UserRole.OWNER)
  @HttpCode(HttpStatus.OK)
  async listUsers(@CurrentUser() user: JwtUser) {
    const data = await this.usersService.listUsers(user.tenantId);
    return { data };
  }

  @Post('invite')
  @UseGuards(RolesGuard)
  @Roles(UserRole.OWNER)
  @HttpCode(HttpStatus.CREATED)
  @AuditAction('USER_INVITE')
  async inviteUser(@CurrentUser() user: JwtUser, @Body() body: unknown) {
    const parsed = inviteUserSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten().fieldErrors);
    const data = await this.usersService.inviteUser(user.tenantId, parsed.data);
    return { data };
  }

  @Patch(':id/role')
  @UseGuards(RolesGuard)
  @Roles(UserRole.OWNER)
  @HttpCode(HttpStatus.OK)
  @AuditAction('SETTINGS_CHANGE')
  async changeRole(@CurrentUser() user: JwtUser, @Param('id') targetId: string, @Body() body: unknown) {
    const parsed = z.object({ role: z.enum(['OWNER', 'ASSISTANT']) }).safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten().fieldErrors);
    const data = await this.usersService.changeRole(user.id, user.tenantId, targetId, parsed.data.role);
    return { data };
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @AuditAction('USER_REMOVE')
  async removeUser(@CurrentUser() user: JwtUser, @Param('id') targetId: string) {
    await this.usersService.removeUser(user.id, user.tenantId, targetId);
  }
}
