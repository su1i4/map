import type { Metadata } from "next";
import { PromoAdminPage } from "./promo-admin";

export const metadata: Metadata = { title: "Промокоды" };

export default function Page() {
  return <PromoAdminPage />;
}
