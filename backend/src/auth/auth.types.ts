import { UserRole } from '../users/user.entity';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
}

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
}

export interface RequestMeta {
  userAgent: string | null;
  ip: string | null;
}
