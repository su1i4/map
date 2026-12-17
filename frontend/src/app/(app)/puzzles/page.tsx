import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PuzzlesHub } from "./puzzles-hub";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("puzzles") };
}

export default function Page() {
  return <PuzzlesHub />;
}
