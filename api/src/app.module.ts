import { Module } from '@nestjs/common';
import { HealthModule } from './modules/health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { MarketplaceModule } from './modules/marketplace/marketplace.module';

@Module({
  imports: [HealthModule, AuthModule, MarketplaceModule],
})
export class AppModule {}
