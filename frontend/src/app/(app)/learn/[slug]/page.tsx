import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { LessonPage } from "./lesson-page";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("lesson") };
}

export default function Page() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <LessonPage />
    </Suspense>
  );
}
