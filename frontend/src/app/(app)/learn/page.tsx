import type { Metadata } from "next";
import { LearnMapView } from "./learn-map";

export const metadata: Metadata = { title: "Обучение" };

export default function Page() {
  return <LearnMapView />;
}
