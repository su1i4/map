import type { Metadata } from "next";
import { Suspense } from "react";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { TrainPage } from "./train-page";

export const metadata: Metadata = { title: "Задачи" };

export default function Page() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <TrainPage />
    </Suspense>
  );
}
