import { MiniBoard } from "@/widgets/decor/mini-board";
import { Logo } from "@/shared/ui/logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh flex-1 lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-brand-900 p-10 text-white lg:flex">
        <Logo tone="light" />
        <div className="mx-auto w-full max-w-sm">
          <MiniBoard className="rotate-[-4deg]" />
        </div>
        <blockquote className="max-w-md text-lg text-white/85">
          «Помогают не правила, а понимание. Каждая задача — шаг к тому, чтобы видеть доску иначе.»
        </blockquote>
      </aside>
      <main className="flex flex-col px-4 py-8 sm:px-6">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
