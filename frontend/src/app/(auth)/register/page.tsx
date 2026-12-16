import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterForm } from "@/features/auth";
import { FormSkeleton } from "@/widgets/auth-gate/form-skeleton";
import { GuestGate } from "@/widgets/auth-gate/guest-gate";

export const metadata: Metadata = { title: "Регистрация" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight text-ink">Создайте аккаунт</h1>
      <p className="mt-2 mb-8 text-muted">Бесплатно. Прогресс сохраняется на всех устройствах</p>
      <Suspense fallback={<FormSkeleton fields={4} />}>
        <GuestGate>
          <RegisterForm />
        </GuestGate>
      </Suspense>
    </>
  );
}
