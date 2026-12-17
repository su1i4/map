import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PricingPage } from "./pricing-page";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("pricing") };
}

export default function Page() {
  return <PricingPage />;
}
