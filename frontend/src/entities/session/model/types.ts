export type UserRole = "user" | "content_manager" | "admin";
export type UserLocale = "ru" | "ky" | "en";

export interface User {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  locale: UserLocale;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  expiresIn: number;
  user: User;
}

export type SessionStatus = "loading" | "authenticated" | "guest";
