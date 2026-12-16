import {
  BadRequestException,
  INestApplication,
  ValidationError,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { ErrorCode } from './common/error-codes';
import { EnvConfig } from './config/env.validation';

/** Общая настройка приложения — используется и в main.ts, и в e2e-тестах. */
export function setupApp(app: INestApplication): void {
  const config = app.get<ConfigService<EnvConfig, true>>(ConfigService);
  const express = app as NestExpressApplication;

  if (config.get('TRUST_PROXY', { infer: true })) {
    express.set('trust proxy', 1);
  }
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({
    origin: config.get('FRONTEND_URL', { infer: true }),
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors: ValidationError[]) =>
        new BadRequestException({
          statusCode: 400,
          message: ErrorCode.ValidationFailed,
          errors: flatten(errors),
        }),
    }),
  );
  app.enableShutdownHooks();
}

/** { field: 'email', codes: ['INVALID_EMAIL'] } — удобно мапить на поля формы. */
function flatten(
  errors: ValidationError[],
  parent = '',
): { field: string; codes: string[] }[] {
  return errors.flatMap((err) => {
    const field = parent ? `${parent}.${err.property}` : err.property;
    const own = err.constraints
      ? [{ field, codes: [...new Set(Object.values(err.constraints))] }]
      : [];
    return [...own, ...flatten(err.children ?? [], field)];
  });
}
