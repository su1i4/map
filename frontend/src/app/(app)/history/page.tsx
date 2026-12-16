import type { Metadata } from "next";
import { Suspense } from "react";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { HistoryPage } from "./history-page";

export const metadata: Metadata = { title: "История" };

export default function Page() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <HistoryPage />
    </Suspense>
  );
}
