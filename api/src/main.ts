import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import fastifyCookie from '@fastify/cookie';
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

  app.enableCors({
    origin: true,
    credentials: true,
  });

  await app.listen(process.env.PORT ? Number(process.env.PORT) : 3000, '0.0.0.0');
  console.log(`API running on http://localhost:${process.env.PORT ?? 3000}`);
}

bootstrap();
