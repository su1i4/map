import type { Metadata } from "next";
import { Suspense } from "react";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { MockCheckout } from "./mock-checkout";

export const metadata: Metadata = { title: "Оплата (тест)" };

export default function Page() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <MockCheckout />
    </Suspense>
  );
}
