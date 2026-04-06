import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import fastifyCookie from '@fastify/cookie';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
  );

  // Register @fastify/cookie so HTTP-only refresh token cookies work
  // (ADR-007 Rule 1: refresh tokens must be in HTTP-only secure cookies)
  await app.register(fastifyCookie as Parameters<typeof app.register>[0]);

  app.setGlobalPrefix('api/v1');

  // Global exception filter — converts AppError / HttpException / unknown
  // errors to standardised envelopes without leaking internals (ADR-012, ADR-014).
  app.useGlobalFilters(new AllExceptionsFilter());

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
  });

  await app.listen(process.env.PORT ? Number(process.env.PORT) : 3000, '0.0.0.0');
  console.log(`API running on http://localhost:${process.env.PORT ?? 3000}`);
}

bootstrap();
