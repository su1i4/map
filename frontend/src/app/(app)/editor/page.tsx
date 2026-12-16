import type { Metadata } from "next";
import { Suspense } from "react";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { EditorPage } from "./editor-page";

export const metadata: Metadata = { title: "Редактор позиций" };

export default function Page() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <EditorPage />
    </Suspense>
  );
}
