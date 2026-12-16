import { ApiError, NETWORK_ERROR, toApiError } from "./errors";

/**
 * Обработчики авторизации регистрирует слой session (shared не знает про entities).
 */
export interface AuthHandlers {
  getAccessToken: () => string | null;
  /** Обновить access-токен. Вернуть новый токен или null, если сессии больше нет. */
  refresh: () => Promise<string | null>;
}

let authHandlers: AuthHandlers | null = null;

export function configureApiAuth(handlers: AuthHandlers): void {
  authHandlers = handlers;
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Подставлять access-токен и обновлять его при 401. По умолчанию true. */
  auth?: boolean;
  signal?: AbortSignal;
}

const API_PREFIX = "/api";

export async function apiFetch<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { auth = true } = options;
  const res = await send(path, options, auth ? authHandlers?.getAccessToken() : null);

  if (res.status === 401 && auth && authHandlers) {
    const fresh = await authHandlers.refresh();
    if (fresh) {
      return parse<T>(await send(path, options, fresh));
    }
  }
  return parse<T>(res);
}

async function send(
  path: string,
  { method = "GET", body, signal }: ApiRequestOptions,
  token: string | null | undefined,
): Promise<Response> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    return await fetch(`${API_PREFIX}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
      cache: "no-store",
      signal,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new ApiError(0, NETWORK_ERROR);
  }
}

async function parse<T>(res: Response): Promise<T> {
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
