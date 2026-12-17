import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ProgressPage } from "./progress-page";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("progress") };
}

export default function Page() {
  return <ProgressPage />;
}
