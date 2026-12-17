import { MiniBoard } from "@/widgets/decor/mini-board";
import { getTranslations } from "next-intl/server";
import { LocaleSwitcher } from "@/features/locale-switcher";
import { Logo } from "@/shared/ui/logo";

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const t = await getTranslations("auth");
  return (
    <div className="grid min-h-dvh flex-1 lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-brand-900 p-10 text-white lg:flex">
        <Logo tone="light" />
        <div className="mx-auto w-full max-w-sm">
          <MiniBoard className="rotate-[-4deg]" />
        </div>
        <blockquote className="max-w-md text-lg text-white/85">
          {t("quote")}
        </blockquote>
      </aside>
      <main className="flex flex-col px-4 py-8 sm:px-6">
        <div className="flex items-center justify-between">
          <span className="lg:invisible">
            <Logo />
          </span>
          <LocaleSwitcher />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
