/** Разрешаем редирект только на свои страницы: "/x", но не "//evil.com" и не "/\\evil". */
export function safeRedirectPath(
  value: string | null | undefined,
  fallback = "/dashboard",
): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  return value;
}
