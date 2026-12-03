import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ProductsService } from './products.service';

@Controller('products')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(@CurrentUser() user: { tenantId: string }, @Query('search') search = '', @Query('status') status = 'active', @Query('page') page = '1', @Query('marketplace') marketplace?: string, @Query('storeId') storeId?: string) {
    return this.products.list(user.tenantId, search.trim(), status, Number(page), marketplace, storeId);
  }

  @Get('stores')
  stores(@CurrentUser() user: { tenantId: string }) { return this.products.stores(user.tenantId); }

  @Get(':id')
  detail(@CurrentUser() user: { tenantId: string }, @Param('id') id: string) { return this.products.detail(user.tenantId, id); }

  @Post(':productId/listings')
  @Roles('OWNER')
  createListing(@CurrentUser() user: { tenantId: string }, @Param('productId') productId: string, @Body() body: unknown) { return this.products.saveListing(user.tenantId, productId, body); }

  @Patch(':productId/listings/:id')
  @Roles('OWNER')
  updateListing(@CurrentUser() user: { tenantId: string }, @Param('productId') productId: string, @Param('id') id: string, @Body() body: unknown) { return this.products.saveListing(user.tenantId, productId, body, id); }

  @Post()
  @Roles('OWNER')
  create(@CurrentUser() user: { tenantId: string }, @Body() body: unknown) { return this.products.create(user.tenantId, body); }

  @Patch(':id')
  @Roles('OWNER')
  update(@CurrentUser() user: { tenantId: string }, @Param('id') id: string, @Body() body: unknown) { return this.products.update(user.tenantId, id, body); }

  @Patch(':id/archive')
  @Roles('OWNER')
  archive(@CurrentUser() user: { tenantId: string }, @Param('id') id: string, @Body() body: unknown) { return this.products.archive(user.tenantId, id, body); }
}
