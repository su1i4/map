import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { StaffGate } from "@/widgets/auth-gate/staff-gate";
import { EditLessonPage } from "./edit-lesson-page";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("adminLesson") };
}

export default function Page() {
  return (
    <StaffGate>
      <Suspense fallback={<FullScreenLoader />}>
        <EditLessonPage />
      </Suspense>
    </StaffGate>
  );
}
