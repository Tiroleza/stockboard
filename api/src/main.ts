import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Logger } from '@nestjs/common';
import fastifyCookie from '@fastify/cookie';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
  );

  // Register @fastify/cookie so HTTP-only refresh token cookies work
  // (ADR-007 Rule 1: refresh tokens must be in HTTP-only secure cookies)
  await app.register(fastifyCookie as Parameters<typeof app.register>[0]);

  app.setGlobalPrefix('api/v1');

  // AllExceptionsFilter is registered as an APP_FILTER provider in AppModule
  // so that PrismaService can be injected into it (ADR-007 Rule 6).

  // OpenAPI / Swagger spec (ADR-014: all endpoints must be documented)
  const swaggerConfig = new DocumentBuilder()
    .setTitle('StockBoard API')
    .setDescription('Multichannel e-commerce dashboard API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  app.enableCors({
    origin: true,
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE'],
  });

  const port = process.env.PORT ? Number(process.env.PORT) : 3000;
  await app.listen(port, '0.0.0.0');

  const logger = new Logger('Bootstrap');
  logger.log(`🚀 API running on http://localhost:${port}`);
  logger.log(`📋 Health: http://localhost:${port}/health`);
  logger.log(`📖 Docs:   http://localhost:${port}/api/docs`);
}

bootstrap();
