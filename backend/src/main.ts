import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { setupApp } from './app.setup';
import { EnvConfig } from './config/env.validation';

async function bootstrap(): Promise<void> {
  // rawBody — для проверки подписи уведомлений об оплате
  const app = await NestFactory.create(AppModule, { rawBody: true });
  setupApp(app);
  const port = app
    .get<ConfigService<EnvConfig, true>>(ConfigService)
    .get('PORT', { infer: true });
  await app.listen(port);
  Logger.log(`API: http://localhost:${port}/api`, 'Bootstrap');
}

void bootstrap();
