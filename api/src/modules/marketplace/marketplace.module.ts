import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { MercadoLivreModule } from './adapters/mercadolivre/mercadolivre.module';
import { ShopeeModule } from './adapters/shopee/shopee.module';
import { MarketplaceController } from './marketplace.controller';
import { MarketplaceService } from './marketplace.service';

/**
 * Root marketplace module — owns the public HTTP controller and the per-adapter
 * sub-modules.
 *
 * ADR-002: adapter modules are isolated; only the adapter facade is re-exported.
 * Adding a new marketplace means adding a new sub-module here — no Domain or
 * Presentation layer files need to change.
 */
@Module({
  imports: [PrismaModule, MercadoLivreModule, ShopeeModule],
  controllers: [MarketplaceController],
  providers: [MarketplaceService],
  exports: [MercadoLivreModule, ShopeeModule],
})
export class MarketplaceModule {}
