import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateNameDto } from './dto/update-name.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { EmailChangeRequestDto } from './dto/email-change-request.dto';
import { EmailChangeConfirmDto } from './dto/email-change-confirm.dto';
import { InviteUserDto } from './dto/invite-user.dto';

const BCRYPT_COST = 12;
const EMAIL_CODE_TTL_MS = 15 * 60 * 1000; // 15 minutes

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string, tenantId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId, tenantId, deletedAt: null },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async updateName(userId: string, tenantId: string, dto: UpdateNameDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId, tenantId, deletedAt: null },
    });
    if (!user) throw new NotFoundException('User not found');

    return this.prisma.user.update({
      where: { id: userId },
      data: { name: dto.name, updatedAt: new Date() },
      select: { id: true, name: true, email: true, role: true },
    });
  }

  async changePassword(userId: string, tenantId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId, tenantId, deletedAt: null },
    });
    if (!user) throw new NotFoundException('User not found');

    const isValid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!isValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('New password must differ from current password');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_COST);

    // Invalidate all sessions on password change (ADR-007 Rule 10)
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash, refreshTokenHash: null, updatedAt: new Date() },
    });
  }

  /**
   * Generate a verification code for local development and testing.
   */
  async requestEmailChange(userId: string, tenantId: string, _dto: EmailChangeRequestDto) {
    this.requireLocalEmailChange();
    const user = await this.prisma.user.findUnique({
      where: { id: userId, tenantId, deletedAt: null },
    });
    if (!user) throw new NotFoundException('User not found');

    // Generate a 6-digit numeric code and store its bcrypt hash.
    // newEmail is intentionally empty at this stage — it is provided on confirm.
    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = await bcrypt.hash(code, BCRYPT_COST);
    const expiresAt = new Date(Date.now() + EMAIL_CODE_TTL_MS);

    await this.prisma.emailChangeRequest.upsert({
      where: { userId },
      create: { userId, newEmail: '', codeHash, expiresAt },
      update: { newEmail: '', codeHash, expiresAt },
    });

    return { message: 'Código gerado para teste local', devCode: code };
  }

  /**
   * Verify the code and apply the new email in development and tests.
   */
  async confirmEmailChange(userId: string, tenantId: string, dto: EmailChangeConfirmDto) {
    this.requireLocalEmailChange();
    const request = await this.prisma.emailChangeRequest.findUnique({
      where: { userId },
    });

    if (!request || request.expiresAt < new Date()) {
      throw new BadRequestException('Verification code expired or not found. Request a new one.');
    }

    const isValid = await bcrypt.compare(dto.code, request.codeHash);
    if (!isValid) {
      throw new UnauthorizedException('Invalid verification code');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (user && dto.newEmail === user.email) {
      throw new BadRequestException('New email must differ from current email');
    }

    const emailTaken = await this.prisma.user.findUnique({
      where: { email: dto.newEmail },
    });
    if (emailTaken) throw new ConflictException('Email already in use by another account');

    const [updated] = await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { email: dto.newEmail, updatedAt: new Date() },
        select: { id: true, email: true },
      }),
      this.prisma.emailChangeRequest.delete({ where: { userId } }),
    ]);

    return { email: updated.email };
  }

  private requireLocalEmailChange(): void {
    if (process.env.NODE_ENV === 'production') {
      throw new ServiceUnavailableException('Troca de e-mail indisponível até configurar o envio de mensagens');
    }
  }

  /**
   * Hard-delete the current user.
   * - OWNER: cascade-deletes the entire tenant and all its data.
   * - ASSISTANT: deletes only their own user record.
   */
  async hardDeleteMe(userId: string, tenantId: string, role: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId, tenantId, deletedAt: null },
    });
    if (!user) throw new NotFoundException('User not found');

    if (role === 'OWNER') {
      // Cascade delete all tenant data in correct dependency order
      await this.prisma.$transaction([
        this.prisma.auditLog.deleteMany({ where: { tenantId } }),
        this.prisma.fee.deleteMany({ where: { tenantId } }),
        this.prisma.payment.deleteMany({ where: { tenantId } }),
        this.prisma.orderItem.deleteMany({ where: { order: { tenantId } } }),
        this.prisma.order.deleteMany({ where: { tenantId } }),
        this.prisma.productListing.deleteMany({ where: { tenantId } }),
        this.prisma.product.deleteMany({ where: { tenantId } }),
        this.prisma.marketplaceStore.deleteMany({ where: { tenantId } }),
        this.prisma.marketplaceConnection.deleteMany({ where: { tenantId } }),
        this.prisma.emailChangeRequest.deleteMany({ where: { user: { tenantId } } }),
        this.prisma.user.deleteMany({ where: { tenantId } }),
        this.prisma.tenant.delete({ where: { id: tenantId } }),
      ]);
    } else {
      await this.prisma.$transaction([
        this.prisma.auditLog.deleteMany({ where: { userId } }),
        this.prisma.emailChangeRequest.deleteMany({ where: { userId } }),
        this.prisma.user.delete({ where: { id: userId } }),
      ]);
    }
  }

  // Organization management (OWNER only)

  async listUsers(tenantId: string) {
    return this.prisma.user.findMany({
      where: { tenantId, deletedAt: null },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  async inviteUser(tenantId: string, dto: InviteUserDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already in use');

    const passwordHash = await bcrypt.hash(dto.temporaryPassword, BCRYPT_COST);

    return this.prisma.user.create({
      data: {
        tenantId,
        email: dto.email,
        name: dto.name ?? null,
        passwordHash,
        role: dto.role ?? 'ASSISTANT',
      },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    });
  }

  async changeRole(requesterId: string, tenantId: string, targetId: string, role: 'OWNER' | 'ASSISTANT') {
    if (requesterId === targetId) {
      throw new ForbiddenException('Cannot change your own role.');
    }

    const target = await this.prisma.user.findUnique({
      where: { id: targetId, tenantId, deletedAt: null },
    });
    if (!target) throw new NotFoundException('User not found');

    // Prevent downgrading the last OWNER/Sócio
    if (role === 'ASSISTANT' && target.role === 'OWNER') {
      const ownerCount = await this.prisma.user.count({
        where: { tenantId, role: 'OWNER', deletedAt: null },
      });
      if (ownerCount <= 1) {
        throw new ForbiddenException('Cannot downgrade the last Sócio. Promote another member first.');
      }
    }

    return this.prisma.user.update({
      where: { id: targetId },
      data: { role, updatedAt: new Date() },
      select: { id: true, name: true, email: true, role: true },
    });
  }

  async removeUser(requesterId: string, tenantId: string, targetId: string) {
    if (requesterId === targetId) {
      throw new ForbiddenException('Cannot remove yourself. Use account deletion instead.');
    }

    const target = await this.prisma.user.findUnique({
      where: { id: targetId, tenantId, deletedAt: null },
    });
    if (!target) throw new NotFoundException('User not found');

    await this.prisma.$transaction([
      this.prisma.auditLog.deleteMany({ where: { userId: targetId } }),
      this.prisma.emailChangeRequest.deleteMany({ where: { userId: targetId } }),
      this.prisma.user.delete({ where: { id: targetId } }),
    ]);
  }
}
