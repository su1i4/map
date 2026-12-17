import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LearnMapView } from "./learn-map";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("learn") };
}

export default function Page() {
  return <LearnMapView />;
}
