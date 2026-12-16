import { User, UserLocale, UserRole } from './user.entity';

/** То, что уходит на фронт. Никогда не отдаём сущность целиком. */
export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  locale: UserLocale;
  createdAt: string;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    locale: user.locale,
    createdAt: user.createdAt.toISOString(),
  };
}
