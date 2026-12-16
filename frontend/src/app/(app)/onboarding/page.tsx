import type { Metadata } from "next";
import { Suspense } from "react";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { OnboardingPage } from "./onboarding-page";

export const metadata: Metadata = { title: "Ваш уровень" };

export default function Page() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <OnboardingPage />
    </Suspense>
  );
}
