import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "@/shared/api/errors";

/** Общая ошибка формы: код и (для блокировки) время, до которого аккаунт закрыт. */
export interface FormError {
  code: string;
  lockedUntil?: unknown;
}

/**
 * Раскладывает ошибку API по полям формы (в message поля — код ошибки).
 * Возвращает общую ошибку формы или null, если всё легло на поля.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): FormError | null {
  if (!(error instanceof ApiError)) return { code: "UNKNOWN_ERROR" };

  if (error.code === "EMAIL_TAKEN" && fields.includes("email" as Path<T>)) {
    setError("email" as Path<T>, { message: error.code }, { shouldFocus: true });
    return null;
  }

  if (error.code === "ACCOUNT_LOCKED") {
    return { code: error.code, lockedUntil: error.details.lockedUntil };
  }

  let placed = false;
  for (const [field, codes] of Object.entries(error.fieldErrors)) {
    if (fields.includes(field as Path<T>) && codes[0]) {
      setError(field as Path<T>, { message: codes[0] });
      placed = true;
    }
  }
  return placed ? null : { code: error.code };
}
