import type { Metadata } from "next";
import { Suspense } from "react";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { AnalysisPage } from "./analysis-page";

export const metadata: Metadata = { title: "Анализ" };

export default function Page() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <AnalysisPage />
    </Suspense>
  );
}
