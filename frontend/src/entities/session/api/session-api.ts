import { apiFetch, configureApiAuth } from "@/shared/api/client";
import { ApiError, NETWORK_ERROR } from "@/shared/api/errors";
import { useSessionStore } from "../model/store";
import type { AuthResponse, User } from "../model/types";

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput extends LoginInput {
  displayName: string;
}

const CHANNEL_NAME = "chess-auth";
type AuthMessage = { type: "logout" } | { type: "login" };

let refreshInFlight: Promise<AuthResponse | null> | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;
let channel: BroadcastChannel | null = null;

/**
 * Обновление сессии по refresh-cookie.
 * - Внутри вкладки: один запрос на всех (single-flight).
 * - Между вкладками: Web Locks, чтобы вкладки не ротировали один токен одновременно.
 * Возвращает null, если сессии нет. Сетевые ошибки пробрасывает — это не повод разлогинивать.
 */
export function refreshSession(): Promise<AuthResponse | null> {
  refreshInFlight ??= runExclusive(doRefresh).finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

async function doRefresh(): Promise<AuthResponse | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const data = await apiFetch<AuthResponse>("/auth/refresh", {
        method: "POST",
        auth: false,
      });
      applySession(data);
      return data;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        // Без Web Locks соседняя вкладка могла только что ротировать токен —
        // браузер уже получил новую cookie, пробуем ещё раз.
        if (attempt === 0 && !hasLocks()) {
          await sleep(400);
          continue;
        }
        dropSession();
        return null;
      }
      throw e;
    }
  }
  dropSession();
  return null;
}

/** Восстановление сессии при загрузке приложения (с повторами при сбое сети). */
export async function bootstrapSession(): Promise<void> {
  // Бэк ставит cookie hs=1 вместе с refresh-токеном. Нет флага — точно гость,
  // лишний запрос к /auth/refresh не нужен.
  if (!hasSessionHint()) {
    dropSession();
    return;
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await refreshSession();
      return;
    } catch (e) {
      // Временные сбои (нет сети, 429, 5xx) — не повод считать пользователя гостем.
      const transient =
        e instanceof ApiError &&
        (e.code === NETWORK_ERROR || e.status === 429 || e.status >= 500);
      if (!transient || attempt === 2) break;
      await sleep(1000 * (attempt + 1));
    }
  }
  if (useSessionStore.getState().status === "loading") dropSession();
}

export async function login(input: LoginInput): Promise<User> {
  const data = await apiFetch<AuthResponse>("/auth/login", {
    method: "POST",
    body: input,
    auth: false,
  });
  applySession(data);
  broadcast({ type: "login" });
  return data.user;
}

export async function register(input: RegisterInput): Promise<User> {
  const data = await apiFetch<AuthResponse>("/auth/register", {
    method: "POST",
    body: input,
    auth: false,
  });
  applySession(data);
  broadcast({ type: "login" });
  return data.user;
}

export async function logout(): Promise<void> {
  try {
    await apiFetch<void>("/auth/logout", { method: "POST", auth: false });
  } finally {
    // Даже если сервер недоступен — локально выходим.
    dropSession();
    broadcast({ type: "logout" });
  }
}

export async function logoutEverywhere(): Promise<void> {
  try {
    await apiFetch<void>("/auth/logout-all", { method: "POST" });
  } finally {
    dropSession();
    broadcast({ type: "logout" });
  }
}

/** Вызывается один раз из SessionProvider. Возвращает функцию очистки. */
export function initSessionSync(): () => void {
  configureApiAuth({
    getAccessToken: () => useSessionStore.getState().accessToken,
    refresh: async () => (await refreshSession())?.accessToken ?? null,
  });

  if (typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (event: MessageEvent<AuthMessage>) => {
      if (event.data.type === "logout") dropSession();
      if (event.data.type === "login") void refreshSession().catch(() => undefined);
    };
  }
  return () => {
    channel?.close();
    channel = null;
    clearRefreshTimer();
  };
}

function applySession(data: AuthResponse): void {
  useSessionStore.getState().setSession(data);
  scheduleRefresh(data.expiresIn);
}

function dropSession(): void {
  clearRefreshTimer();
  useSessionStore.getState().clearSession();
}

/** Обновляем access-токен заранее, за минуту до истечения. */
function scheduleRefresh(expiresInSeconds: number): void {
  clearRefreshTimer();
  const delay = Math.max(expiresInSeconds - 60, 10) * 1000;
  refreshTimer = setTimeout(() => {
    void refreshSession().catch(() => undefined);
  }, delay);
}

function clearRefreshTimer(): void {
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = null;
}

function broadcast(message: AuthMessage): void {
  channel?.postMessage(message);
}

function hasSessionHint(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split("; ").some((c) => c === "hs=1");
}

function hasLocks(): boolean {
  return typeof navigator !== "undefined" && "locks" in navigator;
}

function runExclusive<T>(fn: () => Promise<T>): Promise<T> {
  if (!hasLocks()) return fn();
  return navigator.locks.request("chess-auth-refresh", () => fn()) as Promise<T>;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
