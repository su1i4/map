import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { RegisterForm } from "@/features/auth";
import { FormSkeleton } from "@/widgets/auth-gate/form-skeleton";
import { GuestGate } from "@/widgets/auth-gate/guest-gate";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("register") };
}

export default async function Page() {
  const t = await getTranslations("auth");
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight text-ink">{t("registerTitle")}</h1>
      <p className="mt-2 mb-8 text-muted">{t("registerSubtitle")}</p>
      <Suspense fallback={<FormSkeleton fields={4} />}>
        <GuestGate>
          <RegisterForm />
        </GuestGate>
      </Suspense>
    </>
  );
}
