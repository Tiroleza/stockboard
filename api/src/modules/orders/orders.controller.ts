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
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { randomUUID } from 'crypto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OrdersService } from './orders.service';

interface AuthenticatedRequest {
  user: { id: string; tenantId: string; role: string };
}

@ApiTags('Orders')
@ApiBearerAuth()
@Controller('orders')
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @ApiOperation({ summary: 'List orders with cursor-based pagination' })
  @ApiQuery({ name: 'cursor', required: false, description: 'Opaque cursor for next page' })
  @ApiQuery({ name: 'limit', required: false, description: 'Page size (max 100, default 20)' })
  @ApiQuery({ name: 'marketplace', required: false, description: 'Filter by marketplace type' })
  @ApiQuery({ name: 'status', required: false, description: 'Filter by order status' })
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
