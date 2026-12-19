import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { BILLING_ENABLED } from "@/shared/config/billing";
import { Suspense } from "react";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { MockCheckout } from "./mock-checkout";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("mockCheckout") };
}

export default function Page() {
  if (!BILLING_ENABLED) notFound();
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <MockCheckout />
    </Suspense>
  );
}
