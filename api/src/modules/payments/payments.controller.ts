import {
  Controller,
  Get,
  Query,
  UseGuards,
  Request,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PaymentsService } from './payments.service';

interface AuthenticatedRequest {
  user: { id: string; tenantId: string; role: string };
}

@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  async findAll(
    @Request() req: AuthenticatedRequest,
    @Query('cursor') cursor?: string,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit?: number,
    @Query('marketplace') marketplace?: string,
    @Query('status') status?: string,
  ) {
    const { tenantId } = req.user;
    const safeLimit = Math.min(limit ?? 20, 100);

    const [{ data, nextCursor }, total] = await Promise.all([
      this.paymentsService.findAll(tenantId, {
        cursor,
        limit: safeLimit,
        marketplace,
        status,
      }),
      this.paymentsService.countByTenant(tenantId, { marketplace, status }),
    ]);

    return {
      data,
      meta: {
        nextCursor,
        total,
        requestId: randomUUID(),
      },
    };
  }
}
