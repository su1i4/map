import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PromoAdminPage } from "./promo-admin";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("adminPromo") };
}

export default function Page() {
  return <PromoAdminPage />;
}
