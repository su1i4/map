import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { User } from './user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  findById(id: string): Promise<User | null> {
    return this.users.findOne({ where: { id } });
  }

  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.email = :email', { email: email.toLowerCase() })
      .getOne();
  }

  async create(
    data: { email: string; passwordHash: string; displayName: string },
    manager?: EntityManager,
  ): Promise<User> {
    const repo = manager ? manager.getRepository(User) : this.users;
    const user = repo.create({
      email: data.email.toLowerCase(),
      passwordHash: data.passwordHash,
      displayName: data.displayName,
    });
    return repo.save(user);
  }

  async registerFailedLogin(
    user: User,
    maxAttempts: number,
    lockMinutes: number,
  ): Promise<void> {
    // Атомарный инкремент — параллельные запросы не «теряют» попытки.
    await this.users
      .createQueryBuilder()
      .update(User)
      .set({
        failedLoginAttempts: () => '"failed_login_attempts" + 1',
        lockedUntil: () =>
          `CASE WHEN "failed_login_attempts" + 1 >= :max THEN now() + make_interval(mins => :mins) ELSE "locked_until" END`,
      })
      .where('id = :id', { id: user.id })
      .setParameters({ max: maxAttempts, mins: lockMinutes })
      .execute();
  }

  async resetFailedLogins(userId: string): Promise<void> {
    await this.users.update(
      { id: userId },
      { failedLoginAttempts: 0, lockedUntil: null },
    );
  }
}
