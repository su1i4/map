import { useTranslations } from "next-intl";
import { cn } from "@/shared/lib/cn";

export function Spinner({ className }: { className?: string }) {
  const t = useTranslations("common");
  return (
    <span
      role="status"
      aria-label={t("loading")}
      className={cn(
        "inline-block size-5 animate-spin rounded-full border-2 border-current border-r-transparent",
        className,
      )}
    />
  );
}
