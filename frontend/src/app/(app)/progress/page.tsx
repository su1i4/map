import type { Metadata } from "next";
import { ProgressPage } from "./progress-page";

export const metadata: Metadata = { title: "Прогресс" };

export default function Page() {
  return <ProgressPage />;
}
