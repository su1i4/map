/** Ошибка от API в одном формате для всего фронта. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    /** Код ошибки бэка: EMAIL_TAKEN, INVALID_CREDENTIALS, ... */
    readonly code: string,
    readonly fieldErrors: Record<string, string[]> = {},
    readonly details: Record<string, unknown> = {},
  ) {
    super(code);
    this.name = "ApiError";
  }
}

interface RawErrorBody {
  message?: unknown;
  errors?: unknown;
  [key: string]: unknown;
}

export async function toApiError(res: Response): Promise<ApiError> {
  let body: RawErrorBody = {};
  try {
    body = (await res.json()) as RawErrorBody;
  } catch {
    // тело не JSON (например, 502 от прокси)
  }
  const code =
    typeof body.message === "string" ? body.message : defaultCode(res.status);
  const fieldErrors: Record<string, string[]> = {};
  if (Array.isArray(body.errors)) {
    for (const e of body.errors as { field?: unknown; codes?: unknown }[]) {
      if (typeof e.field === "string" && Array.isArray(e.codes)) {
        fieldErrors[e.field] = e.codes.filter(
          (c): c is string => typeof c === "string",
        );
      }
    }
  }
  return new ApiError(res.status, code, fieldErrors, body);
}

function defaultCode(status: number): string {
  if (status === 429) return "TOO_MANY_REQUESTS";
  if (status >= 500) return "SERVER_ERROR";
  return "UNKNOWN_ERROR";
}

export const NETWORK_ERROR = "NETWORK_ERROR";
