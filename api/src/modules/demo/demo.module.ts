import { Module } from '@nestjs/common';
import { DemoController } from './demo.controller';
import { DemoService } from './demo.service';
import { PrismaModule } from '../prisma/prisma.module';
import { RedisModule } from '../redis/redis.module';
@Module({ imports: [PrismaModule, RedisModule], controllers: [DemoController], providers: [DemoService] })
export class DemoModule {}
