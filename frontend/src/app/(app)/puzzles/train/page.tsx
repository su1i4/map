import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { TrainPage } from "./train-page";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("puzzleTrainer") };
}

export default function Page() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <TrainPage />
    </Suspense>
  );
}
