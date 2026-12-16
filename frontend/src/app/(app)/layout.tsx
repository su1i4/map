import { Suspense } from "react";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { AchievementToaster } from "@/widgets/achievement-toaster/achievement-toaster";
import { AppHeader } from "@/widgets/app-header/app-header";
import { AuthGate } from "@/widgets/auth-gate/auth-gate";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    // AuthGate и шапка читают адрес страницы (usePathname) — на динамических маршрутах это требует Suspense
    <Suspense fallback={<FullScreenLoader />}>
      <AuthGate>
        <AppHeader />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
        <AchievementToaster />
      </AuthGate>
    </Suspense>
  );
}
