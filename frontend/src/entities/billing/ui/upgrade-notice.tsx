import Link from "next/link";
import { useTranslations } from "next-intl";
import { cn } from "@/shared/lib/cn";

/** Плашка «нужен Premium / лимит исчерпан» со ссылкой на тарифы. */
export function UpgradeNotice({
  title,
  text,
  className,
}: {
  title: string;
  text?: string;
  className?: string;
}) {
  const t = useTranslations("billing");
  return (
    <div
      className={cn("rounded-2xl border border-gold/60 bg-gold/10 p-5", className)}
      role="status"
      data-testid="upgrade-notice"
    >
      <p className="text-lg font-bold text-ink">
        <span aria-hidden>👑 </span>
        {title}
      </p>
      {text && <p className="mt-1 text-sm text-muted">{text}</p>}
      <Link
        href="/pricing"
        className="mt-3 inline-flex h-10 items-center rounded-xl bg-ink px-4 text-sm font-semibold text-white hover:bg-ink/90"
      >
        {t("seePremium")}
      </Link>
    </div>
  );
}
