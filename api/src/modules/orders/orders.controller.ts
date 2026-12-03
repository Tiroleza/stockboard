import {
  Controller,
  Get,
  Query,
  UseGuards,
  Request,
  ParseIntPipe,
  DefaultValuePipe,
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
  @ApiQuery({ name: 'dateFrom', required: false, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'dateTo', required: false, description: 'End date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'search', required: false, description: 'Search by external order ID' })
  @ApiQuery({ name: 'minAmountCents', required: false, description: 'Minimum total amount in cents' })
  @ApiQuery({ name: 'maxAmountCents', required: false, description: 'Maximum total amount in cents' })
  @ApiQuery({ name: 'attentionPreset', required: false, description: 'Attention filter preset' })
  async findAll(
    @Request() req: AuthenticatedRequest,
    @Query('cursor') cursor?: string,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit?: number,
    @Query('marketplace') marketplace?: string,
    @Query('status') status?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('search') search?: string,
    @Query('minAmountCents') minAmountCents?: string,
    @Query('maxAmountCents') maxAmountCents?: string,
    @Query('attentionPreset') attentionPreset?: string,
    @Query('reconciliation') reconciliation?: string,
  ) {
    const { tenantId } = req.user;
    const safeLimit = Math.min(limit ?? 20, 100);
    const filters = {
      marketplace,
      status,
      dateFrom,
      dateTo,
      search,
      minAmountCents: minAmountCents ? Number(minAmountCents) : undefined,
      maxAmountCents: maxAmountCents ? Number(maxAmountCents) : undefined,
      attentionPreset,
      reconciliation,
    };

    const [{ data, nextCursor }, total] = await Promise.all([
      this.ordersService.findAll(tenantId, {
        cursor,
        limit: safeLimit,
        ...filters,
      }),
      this.ordersService.countByTenant(tenantId, filters),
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
