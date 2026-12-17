import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { AnalysisPage } from "./analysis-page";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("analysis") };
}

export default function Page() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <AnalysisPage />
    </Suspense>
  );
}
