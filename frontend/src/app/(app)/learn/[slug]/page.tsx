import type { Metadata } from "next";
import { Suspense } from "react";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { LessonPage } from "./lesson-page";

export const metadata: Metadata = { title: "Урок" };

export default function Page() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <LessonPage />
    </Suspense>
  );
}
