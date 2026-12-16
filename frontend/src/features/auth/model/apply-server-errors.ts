import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "@/shared/api/errors";
import { errorMessage, formatLockedUntil } from "@/shared/lib/messages";

/**
 * Раскладывает ошибку API по полям формы.
 * Возвращает текст для общего блока ошибки (или null, если всё легло на поля).
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): string | null {
  if (!(error instanceof ApiError)) return errorMessage("UNKNOWN_ERROR");

  if (error.code === "EMAIL_TAKEN" && fields.includes("email" as Path<T>)) {
    setError("email" as Path<T>, { message: errorMessage(error.code) }, { shouldFocus: true });
    return null;
  }

  if (error.code === "ACCOUNT_LOCKED") {
    const until = formatLockedUntil(error.details.lockedUntil);
    return until
      ? `${errorMessage(error.code)} до ${until}`
      : errorMessage(error.code);
  }

  let placed = false;
  for (const [field, codes] of Object.entries(error.fieldErrors)) {
    if (fields.includes(field as Path<T>) && codes[0]) {
      setError(field as Path<T>, { message: errorMessage(codes[0]) });
      placed = true;
    }
  }
  return placed ? null : errorMessage(error.code);
}
