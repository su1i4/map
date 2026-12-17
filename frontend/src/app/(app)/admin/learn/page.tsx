import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CoursesAdmin } from "@/features/lesson-admin";
import { StaffGate } from "@/widgets/auth-gate/staff-gate";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("adminLearn") };
}

export default function Page() {
  return (
    <StaffGate>
      <CoursesAdmin />
    </StaffGate>
  );
}
