import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { BILLING_ENABLED } from "@/shared/config/billing";
import { PromoAdminPage } from "./promo-admin";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("adminPromo") };
}

export default function Page() {
  if (!BILLING_ENABLED) notFound();
  return <PromoAdminPage />;
}
