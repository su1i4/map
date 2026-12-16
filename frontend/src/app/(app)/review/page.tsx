import type { Metadata } from "next";
import { ReviewSession } from "@/features/review-session";

export const metadata: Metadata = { title: "Повтор ошибок" };

export default function Page() {
  return (
    <>
      <h1 className="sr-only">Повтор ошибок</h1>
      <ReviewSession />
    </>
  );
}
