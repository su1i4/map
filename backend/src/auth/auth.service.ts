import {
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { DataSource, QueryFailedError } from 'typeorm';
import { ErrorCode } from '../common/error-codes';
import { EnvConfig } from '../config/env.validation';
import { User } from '../users/user.entity';
import { PublicUser, toPublicUser } from '../users/user.mapper';
import { UsersService } from '../users/users.service';
import { AccessTokenPayload, RequestMeta } from './auth.types';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import {
  IssuedRefreshToken,
  RefreshTokensService,
} from './refresh-tokens.service';

const ARGON2_OPTIONS: argon2.HashOptions = {
  type: argon2.argon2id,
  memoryCost: 19_456, // 19 MiB — рекомендация OWASP
  timeCost: 2,
  parallelism: 1,
};

export interface AuthResult {
  accessToken: string;
  expiresIn: number;
  user: PublicUser;
  refresh: IssuedRefreshToken;
}

@Injectable()
export class AuthService implements OnModuleInit {
  /** Хеш-пустышка: проверяем его, если email не найден, чтобы время ответа не выдавало, есть ли аккаунт. */
  private dummyHash = '';

  constructor(
    private readonly users: UsersService,
    private readonly refreshTokens: RefreshTokensService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<EnvConfig, true>,
    private readonly dataSource: DataSource,
  ) {}

  async onModuleInit(): Promise<void> {
    this.dummyHash = await argon2.hash(
      'dummy-password-for-timing',
      ARGON2_OPTIONS,
    );
  }

  async register(dto: RegisterDto, meta: RequestMeta): Promise<AuthResult> {
    const passwordHash = await argon2.hash(dto.password, ARGON2_OPTIONS);
    try {
      // Пользователь и сессия создаются атомарно.
      const { user, refresh } = await this.dataSource.transaction(async (m) => {
        const created = await this.users.create(
          { email: dto.email, passwordHash, displayName: dto.displayName },
          m,
        );
        const issued = await this.refreshTokens.createSession(
          created.id,
          meta,
          m,
        );
        return { user: created, refresh: issued };
      });
      return this.buildResult(user, refresh);
    } catch (e) {
      if (isUniqueViolation(e)) {
        throw new ConflictException(ErrorCode.EmailTaken);
      }
      throw e;
    }
  }

  async login(dto: LoginDto, meta: RequestMeta): Promise<AuthResult> {
    const user = await this.users.findByEmailWithPassword(dto.email);
    if (!user) {
      await argon2.verify(this.dummyHash, dto.password);
      throw new UnauthorizedException(ErrorCode.InvalidCredentials);
    }

    const now = Date.now();
    if (user.lockedUntil && user.lockedUntil.getTime() > now) {
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: ErrorCode.AccountLocked,
          lockedUntil: user.lockedUntil.toISOString(),
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (user.lockedUntil) {
      // Блокировка истекла — даём полный набор попыток заново.
      await this.users.resetFailedLogins(user.id);
    }

    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) {
      await this.users.registerFailedLogin(
        user,
        this.config.get('LOGIN_MAX_ATTEMPTS', { infer: true }),
        this.config.get('LOGIN_LOCK_MINUTES', { infer: true }),
      );
      throw new UnauthorizedException(ErrorCode.InvalidCredentials);
    }
    if (user.failedLoginAttempts > 0) {
      await this.users.resetFailedLogins(user.id);
    }

    const refresh = await this.refreshTokens.createSession(user.id, meta);
    return this.buildResult(user, refresh);
  }

  async refresh(rawToken: string | undefined, meta: RequestMeta) {
    if (!rawToken)
      throw new UnauthorizedException(ErrorCode.InvalidRefreshToken);
    const rotated = await this.refreshTokens.rotate(rawToken, meta);
    if (!rotated.ok) {
      throw new UnauthorizedException(ErrorCode.InvalidRefreshToken);
    }
    const user = await this.users.findById(rotated.userId);
    if (!user) throw new UnauthorizedException(ErrorCode.InvalidRefreshToken);
    return this.buildResult(user, rotated.next);
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (rawToken) await this.refreshTokens.revokeByRawToken(rawToken);
  }

  async logoutAll(userId: string): Promise<void> {
    await this.refreshTokens.revokeAllForUser(userId);
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthorizedException(ErrorCode.Unauthorized);
    return toPublicUser(user);
  }

  private async buildResult(
    user: User,
    refresh: IssuedRefreshToken,
  ): Promise<AuthResult> {
    const expiresIn = this.config.get('JWT_ACCESS_TTL_SECONDS', {
      infer: true,
    });
    const payload: AccessTokenPayload = { sub: user.id, role: user.role };
    const accessToken = await this.jwt.signAsync(payload, { expiresIn });
    return { accessToken, expiresIn, user: toPublicUser(user), refresh };
  }
}

function isUniqueViolation(e: unknown): boolean {
  if (!(e instanceof QueryFailedError)) return false;
  const driverError = (
    e as QueryFailedError & { driverError?: { code?: string } }
  ).driverError;
  return driverError?.code === '23505';
}
