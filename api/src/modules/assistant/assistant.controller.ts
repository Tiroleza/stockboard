import { BadRequestException, Body, Controller, Get, Header, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AssistantService } from './assistant.service';

const questionSchema = z.strictObject({
  message: z.string().trim().min(1).max(300),
  period: z.enum(['7', '30', '90']).default('30'),
});

@ApiTags('Assistant')
@ApiBearerAuth()
@Controller('assistant')
@UseGuards(JwtAuthGuard, ThrottlerGuard)
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  @Get('alerts')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Lista alertas operacionais da loja para o assistente' })
  async alerts(@CurrentUser() user: { tenantId: string }) {
    return {
      data: await this.assistant.getAlerts(user.tenantId),
      meta: { requestId: randomUUID(), timestamp: new Date().toISOString() },
    };
  }

  @Post('messages')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Responde a uma pergunta sobre os indicadores da loja' })
  @ApiBody({
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['message'],
      properties: {
        message: { type: 'string', minLength: 1, maxLength: 300 },
        period: { type: 'string', enum: ['7', '30', '90'], default: '30' },
      },
    },
  })
  async ask(@CurrentUser() user: { tenantId: string }, @Body() body: unknown) {
    const question = questionSchema.safeParse(body);
    if (!question.success) {
      throw new BadRequestException('Envie uma pergunta de até 300 caracteres e selecione um período válido.');
    }
    const { message, period } = question.data;
    return {
      data: await this.assistant.ask(user.tenantId, message, period),
      meta: { requestId: randomUUID(), timestamp: new Date().toISOString() },
    };
  }
}
