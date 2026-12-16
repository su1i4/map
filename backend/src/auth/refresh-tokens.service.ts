import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import {
  DataSource,
  EntityManager,
  IsNull,
  LessThan,
  Repository,
} from 'typeorm';
import { EnvConfig } from '../config/env.validation';
import { RequestMeta } from './auth.types';
import { RefreshToken } from './refresh-token.entity';

/** Сколько мс после ротации старый токен считаем «гонкой вкладок», а не кражей. */
const ROTATION_GRACE_MS = 10_000;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface IssuedRefreshToken {
  /** Значение для cookie: `${id}.${secret}` */
  token: string;
  expiresAt: Date;
}

export type RotateResult =
  | { ok: true; userId: string; next: IssuedRefreshToken }
  | { ok: false; reason: 'invalid' | 'expired' | 'race' | 'reuse' };

@Injectable()
export class RefreshTokensService {
  constructor(
    @InjectRepository(RefreshToken)
    private readonly tokens: Repository<RefreshToken>,
    private readonly dataSource: DataSource,
    private readonly config: ConfigService<EnvConfig, true>,
  ) {}

  /** Новая сессия (новая семья токенов) — при входе/регистрации. */
  async createSession(
    userId: string,
    meta: RequestMeta,
    manager?: EntityManager,
  ): Promise<IssuedRefreshToken> {
    const repo = manager ? manager.getRepository(RefreshToken) : this.tokens;
    // Попутно чистим протухшие токены этого пользователя.
    await repo.delete({ userId, expiresAt: LessThan(new Date()) });
    return this.issue(repo, userId, randomUUID(), meta);
  }

  /** Ротация: старый токен гасим, выдаём новый в той же семье. */
  async rotate(rawToken: string, meta: RequestMeta): Promise<RotateResult> {
    const parsed = this.parse(rawToken);
    if (!parsed) return { ok: false, reason: 'invalid' };

    const { result, reuseFamily } = await this.dataSource.transaction(
      async (
        m,
      ): Promise<{ result: RotateResult; reuseFamily: string | null }> => {
        const fail = (
          reason: 'invalid' | 'expired' | 'race' | 'reuse',
          family: string | null = null,
        ) => ({
          result: { ok: false, reason } as RotateResult,
          reuseFamily: family,
        });
        const repo = m.getRepository(RefreshToken);
        // Блокируем строку: два параллельных refresh одного токена не пройдут оба.
        const current = await repo.findOne({
          where: { id: parsed.id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!current || !this.hashMatches(parsed.secret, current.tokenHash)) {
          return fail('invalid');
        }
        const now = Date.now();
        if (current.revokedAt) {
          const sinceRevoke = now - current.revokedAt.getTime();
          if (current.rotated && sinceRevoke < ROTATION_GRACE_MS) {
            return fail('race');
          }
          return fail('reuse', current.familyId);
        }
        if (current.expiresAt.getTime() <= now) {
          return fail('expired');
        }
        current.revokedAt = new Date(now);
        current.rotated = true;
        await repo.save(current);
        const next = await this.issue(
          repo,
          current.userId,
          current.familyId,
          meta,
        );
        return {
          result: { ok: true, userId: current.userId, next },
          reuseFamily: null,
        };
      },
    );

    // Отзыв семьи делаем вне транзакции, которая «провалилась» логически.
    if (reuseFamily) await this.revokeFamily(reuseFamily);
    return result;
  }

  /** Logout текущей сессии. Неверный/чужой токен молча игнорируем. */
  async revokeByRawToken(rawToken: string): Promise<void> {
    const parsed = this.parse(rawToken);
    if (!parsed) return;
    const current = await this.tokens.findOne({ where: { id: parsed.id } });
    if (!current || !this.hashMatches(parsed.secret, current.tokenHash)) return;
    await this.revokeFamily(current.familyId);
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.tokens.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date(), rotated: false },
    );
  }

  private async revokeFamily(familyId: string): Promise<void> {
    await this.tokens.update(
      { familyId, revokedAt: IsNull() },
      { revokedAt: new Date(), rotated: false },
    );
  }

  private async issue(
    repo: Repository<RefreshToken>,
    userId: string,
    familyId: string,
    meta: RequestMeta,
  ): Promise<IssuedRefreshToken> {
    const secret = randomBytes(32).toString('base64url');
    const ttlDays = this.config.get('REFRESH_TTL_DAYS', { infer: true });
    const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);
    const entity = repo.create({
      userId,
      familyId,
      tokenHash: this.hash(secret),
      expiresAt,
      revokedAt: null,
      rotated: false,
      userAgent: meta.userAgent?.slice(0, 512) ?? null,
      ip: meta.ip?.slice(0, 64) ?? null,
    });
    const saved = await repo.save(entity);
    return { token: `${saved.id}.${secret}`, expiresAt };
  }

  private parse(raw: string): { id: string; secret: string } | null {
    if (typeof raw !== 'string' || raw.length > 200) return null;
    const dot = raw.indexOf('.');
    if (dot <= 0) return null;
    const id = raw.slice(0, dot);
    const secret = raw.slice(dot + 1);
    if (!UUID_RE.test(id) || secret.length < 20) return null;
    return { id, secret };
  }

  private hash(secret: string): string {
    return createHash('sha256').update(secret).digest('hex');
  }

  private hashMatches(secret: string, storedHex: string): boolean {
    const a = Buffer.from(this.hash(secret), 'hex');
    const b = Buffer.from(storedHex, 'hex');
    return a.length === b.length && timingSafeEqual(a, b);
  }
}
