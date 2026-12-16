import type { Metadata } from "next";
import { Suspense } from "react";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { BillingPage } from "./billing-page";

export const metadata: Metadata = { title: "Подписка" };

export default function Page() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <BillingPage />
    </Suspense>
  );
}
