import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import { EnvConfig } from '../config/env.validation';
import { PublicUser } from '../users/user.mapper';
import { AuthResult, AuthService } from './auth.service';
import type { AuthenticatedUser, RequestMeta } from './auth.types';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

export const REFRESH_COOKIE = 'rt';
export const REFRESH_COOKIE_PATH = '/api/auth';
/**
 * Флаг «сессия есть» без секрета, читается из JS. Нужен только чтобы фронт
 * не дёргал /auth/refresh у гостей. Подделка ничего не даёт — refresh просто вернёт 401.
 */
export const SESSION_HINT_COOKIE = 'hs';

const authLimit = () => {
  const n = Number(process.env.AUTH_RATE_LIMIT);
  return Number.isFinite(n) && n > 0 ? n : 10;
};
const AUTH_THROTTLE = { default: { limit: authLimit, ttl: 60_000 } };

export interface AuthResponse {
  accessToken: string;
  expiresIn: number;
  user: PublicUser;
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService<EnvConfig, true>,
  ) {}

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const result = await this.auth.register(dto, meta(req));
    return this.respond(res, result);
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const result = await this.auth.login(dto, meta(req));
    return this.respond(res, result);
  }

  // Без строгого лимита: refresh вызывается при каждой загрузке страницы,
  // а подобрать 256-битный секрет перебором невозможно. Действует общий лимит.
  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    try {
      const result = await this.auth.refresh(readCookie(req), meta(req));
      return this.respond(res, result);
    } catch (e) {
      this.clearCookies(res);
      throw e;
    }
  }

  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logout(readCookie(req));
    this.clearCookies(res);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout-all')
  async logoutAll(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logoutAll(user.id);
    this.clearCookies(res);
  }

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser): Promise<PublicUser> {
    return this.auth.me(user.id);
  }

  private respond(res: Response, result: AuthResult): AuthResponse {
    res.cookie(REFRESH_COOKIE, result.refresh.token, {
      ...this.cookieOptions(),
      expires: result.refresh.expiresAt,
    });
    res.cookie(SESSION_HINT_COOKIE, '1', {
      ...this.hintCookieOptions(),
      expires: result.refresh.expiresAt,
    });
    res.setHeader('Cache-Control', 'no-store');
    return {
      accessToken: result.accessToken,
      expiresIn: result.expiresIn,
      user: result.user,
    };
  }

  private clearCookies(res: Response): void {
    res.clearCookie(REFRESH_COOKIE, this.cookieOptions());
    res.clearCookie(SESSION_HINT_COOKIE, this.hintCookieOptions());
  }

  private hintCookieOptions(): CookieOptions {
    return {
      httpOnly: false,
      secure: this.config.get('COOKIE_SECURE', { infer: true }),
      sameSite: 'lax',
      path: '/',
    };
  }

  private cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.get('COOKIE_SECURE', { infer: true }),
      sameSite: 'strict',
      path: REFRESH_COOKIE_PATH,
    };
  }
}

function readCookie(req: Request): string | undefined {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const value = cookies?.[REFRESH_COOKIE];
  return typeof value === 'string' ? value : undefined;
}

function meta(req: Request): RequestMeta {
  return {
    userAgent: req.get('user-agent') ?? null,
    ip: req.ip ?? null,
  };
}
