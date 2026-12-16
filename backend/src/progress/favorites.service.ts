import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { LimitsService } from '../billing/limits.service';
import { ErrorCode } from '../common/error-codes';
import type { UserRole } from '../users/user.entity';
import {
  Collection,
  CollectionItem,
  Favorite,
  FavoriteKind,
} from './progress.entity';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PUZZLE_ID_RE = /^[A-Za-z0-9]{1,16}$/;

export interface FavoriteDto {
  id: string;
  kind: FavoriteKind;
  refId: string;
  createdAt: string;
  collectionIds: string[];
  /** Данные для карточки: зависят от вида */
  data: Record<string, unknown>;
}

@Injectable()
export class FavoritesService {
  constructor(
    @InjectRepository(Favorite)
    private readonly favorites: Repository<Favorite>,
    @InjectRepository(Collection)
    private readonly collections: Repository<Collection>,
    @InjectRepository(CollectionItem)
    private readonly collectionItems: Repository<CollectionItem>,
    private readonly dataSource: DataSource,
    private readonly limits: LimitsService,
  ) {}

  async add(
    userId: string,
    kind: FavoriteKind,
    refId: string,
    role?: UserRole,
  ): Promise<FavoriteDto> {
    const existing = await this.favorites.findOneBy({ userId, kind, refId });
    if (existing) return (await this.enrich([existing]))[0];
    if (!(await this.targetExists(userId, kind, refId))) {
      throw new NotFoundException(ErrorCode.FavoriteTargetNotFound);
    }
    await this.limits.assertBelow(
      userId,
      'favorites',
      await this.favorites.countBy({ userId }),
      role,
    );
    await this.favorites
      .createQueryBuilder()
      .insert()
      .values({ userId, kind, refId })
      .orIgnore()
      .execute();
    const row = await this.favorites.findOneByOrFail({ userId, kind, refId });
    return (await this.enrich([row]))[0];
  }

  async remove(
    userId: string,
    kind: FavoriteKind,
    refId: string,
  ): Promise<void> {
    await this.favorites.delete({ userId, kind, refId });
  }

  /** Какие из переданных объектов уже в избранном. */
  async check(
    userId: string,
    kind: FavoriteKind,
    refIds: string[],
  ): Promise<string[]> {
    if (!refIds.length) return [];
    const rows = await this.favorites.find({
      where: { userId, kind, refId: In(refIds) },
      select: { refId: true },
    });
    return rows.map((r) => r.refId);
  }

  async list(
    userId: string,
    q: {
      kind?: FavoriteKind;
      collectionId?: string;
      limit?: number;
      offset?: number;
    },
  ): Promise<{ items: FavoriteDto[]; total: number }> {
    const qb = this.favorites
      .createQueryBuilder('f')
      .where('f.user_id = :userId', { userId });
    if (q.kind) qb.andWhere('f.kind = :kind', { kind: q.kind });
    if (q.collectionId) {
      await this.ownCollection(userId, q.collectionId);
      qb.andWhere(
        'EXISTS (SELECT 1 FROM collection_items ci WHERE ci.favorite_id = f.id AND ci.collection_id = :cid)',
        { cid: q.collectionId },
      );
    }
    const [rows, total] = await qb
      .orderBy('f.created_at', 'DESC')
      .addOrderBy('f.id', 'ASC')
      .take(q.limit ?? 50)
      .skip(q.offset ?? 0)
      .getManyAndCount();
    const items = await this.enrich(rows);
    return { items, total: total - (rows.length - items.length) };
  }

  // ───────── коллекции ─────────

  async collectionsList(userId: string) {
    const rows = await this.dataSource.query<
      { id: string; name: string; created_at: Date; count: string }[]
    >(
      `SELECT c.id, c.name, c.created_at, count(ci.favorite_id) AS count
         FROM collections c
         LEFT JOIN collection_items ci ON ci.collection_id = c.id
        WHERE c.user_id = $1
        GROUP BY c.id
        ORDER BY c.created_at ASC, c.id ASC`,
      [userId],
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      count: Number(r.count),
      createdAt: new Date(r.created_at).toISOString(),
    }));
  }

  async createCollection(userId: string, name: string, role?: UserRole) {
    await this.limits.assertBelow(
      userId,
      'collections',
      await this.collections.countBy({ userId }),
      role,
    );
    const c = await this.collections.save(
      this.collections.create({ userId, name: name.trim() }),
    );
    return {
      id: c.id,
      name: c.name,
      count: 0,
      createdAt: c.createdAt.toISOString(),
    };
  }

  async renameCollection(userId: string, id: string, name: string) {
    const c = await this.ownCollection(userId, id);
    c.name = name.trim();
    await this.collections.save(c);
    return { id: c.id, name: c.name };
  }

  async removeCollection(userId: string, id: string): Promise<void> {
    const res = await this.collections.delete({ id, userId });
    if (!res.affected)
      throw new NotFoundException(ErrorCode.CollectionNotFound);
  }

  async addToCollection(
    userId: string,
    collectionId: string,
    favoriteId: string,
  ) {
    await this.ownCollection(userId, collectionId);
    await this.ownFavorite(userId, favoriteId);
    await this.collectionItems
      .createQueryBuilder()
      .insert()
      .values({ collectionId, favoriteId })
      .orIgnore()
      .execute();
  }

  async removeFromCollection(
    userId: string,
    collectionId: string,
    favoriteId: string,
  ) {
    await this.ownCollection(userId, collectionId);
    await this.collectionItems.delete({ collectionId, favoriteId });
  }

  // ───────── внутреннее ─────────

  private async ownCollection(userId: string, id: string): Promise<Collection> {
    const c = UUID_RE.test(id)
      ? await this.collections.findOneBy({ id, userId })
      : null;
    if (!c) throw new NotFoundException(ErrorCode.CollectionNotFound);
    return c;
  }

  private async ownFavorite(userId: string, id: string): Promise<Favorite> {
    const f = UUID_RE.test(id)
      ? await this.favorites.findOneBy({ id, userId })
      : null;
    if (!f) throw new NotFoundException(ErrorCode.FavoriteNotFound);
    return f;
  }

  private async targetExists(
    userId: string,
    kind: FavoriteKind,
    refId: string,
  ): Promise<boolean> {
    const q = (sql: string, params: unknown[]) =>
      this.dataSource.query<unknown[]>(sql, params).then((r) => r.length > 0);
    switch (kind) {
      case 'puzzle':
        return (
          PUZZLE_ID_RE.test(refId) &&
          q('SELECT 1 FROM puzzles WHERE id = $1', [refId])
        );
      case 'game':
        return (
          UUID_RE.test(refId) &&
          q('SELECT 1 FROM games WHERE id = $1 AND user_id = $2', [
            refId,
            userId,
          ])
        );
      case 'position':
        return (
          UUID_RE.test(refId) &&
          q('SELECT 1 FROM saved_positions WHERE id = $1 AND user_id = $2', [
            refId,
            userId,
          ])
        );
      case 'lesson':
        return (
          UUID_RE.test(refId) &&
          q('SELECT 1 FROM lessons WHERE id = $1 AND published', [refId])
        );
    }
  }

  /**
   * Подтягивает данные для карточек. Объекты, которых больше нет
   * (удалённая партия или позиция, снятый урок), убираются из избранного.
   */
  private async enrich(rows: Favorite[]): Promise<FavoriteDto[]> {
    if (!rows.length) return [];
    const ids = (k: FavoriteKind) =>
      rows.filter((r) => r.kind === k).map((r) => r.refId);
    const data = new Map<string, Record<string, unknown>>();
    const put = (k: FavoriteKind, id: string, d: Record<string, unknown>) =>
      data.set(`${k}:${id}`, d);

    const userId = rows[0].userId;
    if (ids('puzzle').length) {
      const ps = await this.dataSource.query<
        {
          id: string;
          fen: string;
          moves: string[];
          rating: number;
          themes: string[];
        }[]
      >(
        'SELECT id, fen, moves, rating, themes FROM puzzles WHERE id = ANY($1)',
        [ids('puzzle')],
      );
      for (const p of ps) {
        put('puzzle', p.id, {
          fen: p.fen,
          setupMove: p.moves[0],
          rating: p.rating,
          themes: p.themes,
        });
      }
    }
    if (ids('game').length) {
      const gs = await this.dataSource.query<
        {
          id: string;
          engine_level: number;
          user_color: string;
          result: string;
          status: string;
          moves: string[];
          initial_fen: string;
          created_at: Date;
        }[]
      >(
        `SELECT id, engine_level, user_color, result, status, moves, initial_fen, created_at
           FROM games WHERE id = ANY($1) AND user_id = $2`,
        [ids('game'), userId],
      );
      for (const g of gs) {
        put('game', g.id, {
          engineLevel: g.engine_level,
          userColor: g.user_color,
          result: g.result,
          status: g.status,
          moveCount: g.moves.length,
          initialFen: g.initial_fen,
          createdAt: new Date(g.created_at).toISOString(),
        });
      }
    }
    if (ids('position').length) {
      const ps = await this.dataSource.query<
        { id: string; fen: string; title: string; note: string }[]
      >(
        'SELECT id, fen, title, note FROM saved_positions WHERE id = ANY($1::uuid[]) AND user_id = $2',
        [ids('position'), userId],
      );
      for (const p of ps)
        put('position', p.id, { fen: p.fen, title: p.title, note: p.note });
    }
    if (ids('lesson').length) {
      const ls = await this.dataSource.query<
        {
          id: string;
          slug: string;
          title: string;
          summary: string;
          course_title: string;
          level: number;
        }[]
      >(
        `SELECT l.id, l.slug, l.title, l.summary, c.title AS course_title, c.level
           FROM lessons l JOIN courses c ON c.id = l.course_id
          WHERE l.id = ANY($1::uuid[]) AND l.published AND c.published`,
        [ids('lesson')],
      );
      for (const l of ls) {
        put('lesson', l.id, {
          slug: l.slug,
          title: l.title,
          summary: l.summary,
          courseTitle: l.course_title,
          level: l.level,
        });
      }
    }

    const links = await this.collectionItems.find({
      where: { favoriteId: In(rows.map((r) => r.id)) },
    });
    const byFav = new Map<string, string[]>();
    for (const l of links)
      byFav.set(l.favoriteId, [
        ...(byFav.get(l.favoriteId) ?? []),
        l.collectionId,
      ]);

    const out: FavoriteDto[] = [];
    const missing: string[] = [];
    for (const r of rows) {
      const d = data.get(`${r.kind}:${r.refId}`);
      if (!d) {
        missing.push(r.id);
        continue;
      }
      out.push({
        id: r.id,
        kind: r.kind,
        refId: r.refId,
        createdAt: r.createdAt.toISOString(),
        collectionIds: byFav.get(r.id) ?? [],
        data: d,
      });
    }
    // Снятый с публикации урок может вернуться — его не удаляем, только скрываем.
    const toDelete = rows
      .filter((r) => missing.includes(r.id) && r.kind !== 'lesson')
      .map((r) => r.id);
    if (toDelete.length) await this.favorites.delete({ id: In(toDelete) });
    return out;
  }
}
