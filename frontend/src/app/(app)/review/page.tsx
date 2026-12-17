import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ReviewSession } from "@/features/review-session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("review") };
}

export default function Page() {
  return (
    <>
      <h1 className="sr-only">Повтор ошибок</h1>
      <ReviewSession />
    </>
  );
}
