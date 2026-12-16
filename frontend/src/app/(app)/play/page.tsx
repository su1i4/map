import type { Metadata } from "next";
import { Suspense } from "react";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { PlayPage } from "./play-page";

export const metadata: Metadata = { title: "Игра с движком" };

export default function Page() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <PlayPage />
    </Suspense>
  );
}
