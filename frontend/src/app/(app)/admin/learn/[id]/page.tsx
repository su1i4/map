import type { Metadata } from "next";
import { Suspense } from "react";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { StaffGate } from "@/widgets/auth-gate/staff-gate";
import { EditLessonPage } from "./edit-lesson-page";

export const metadata: Metadata = { title: "Редактор урока" };

export default function Page() {
  return (
    <StaffGate>
      <Suspense fallback={<FullScreenLoader />}>
        <EditLessonPage />
      </Suspense>
    </StaffGate>
  );
}
