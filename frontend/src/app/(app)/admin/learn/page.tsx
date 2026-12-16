import type { Metadata } from "next";
import { CoursesAdmin } from "@/features/lesson-admin";
import { StaffGate } from "@/widgets/auth-gate/staff-gate";

export const metadata: Metadata = { title: "Админка уроков" };

export default function Page() {
  return (
    <StaffGate>
      <CoursesAdmin />
    </StaffGate>
  );
}
