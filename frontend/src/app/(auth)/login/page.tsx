import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/features/auth";
import { FormSkeleton } from "@/widgets/auth-gate/form-skeleton";
import { GuestGate } from "@/widgets/auth-gate/guest-gate";

export const metadata: Metadata = { title: "Вход" };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight text-ink">С возвращением</h1>
      <p className="mt-2 mb-8 text-muted">Войдите, чтобы продолжить обучение</p>
      <Suspense fallback={<FormSkeleton fields={2} />}>
        <GuestGate>
          <LoginForm />
        </GuestGate>
      </Suspense>
    </>
  );
}
