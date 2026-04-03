import {
  Controller,
  Get,
  Query,
  UseGuards,
  Request,
  ParseIntPipe,
  DefaultValuePipe,
  Optional,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OrdersService } from './orders.service';

interface AuthenticatedRequest {
  user: { id: string; tenantId: string; role: string };
}

@Controller('orders')
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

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
      this.ordersService.findAll(tenantId, {
        cursor,
        limit: safeLimit,
        marketplace,
        status,
      }),
      this.ordersService.countByTenant(tenantId, { marketplace, status }),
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
