import { Module } from '@nestjs/common';
import { FinancialModule } from '../financial/financial.module';
import { AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';

@Module({
  imports: [FinancialModule],
  controllers: [AssistantController],
  providers: [AssistantService],
})
export class AssistantModule {}
