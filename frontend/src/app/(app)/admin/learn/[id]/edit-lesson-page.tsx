"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { learnAdminApi } from "@/entities/lesson/api";
import type { AdminCourse, AdminLesson } from "@/entities/lesson/types";
import { LessonEditor } from "@/features/lesson-admin";
import { ApiError } from "@/shared/api/errors";
import { useErrorText } from "@/shared/lib/messages";
import { ErrorAlert } from "@/shared/ui/alert";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";

export function EditLessonPage() {
  const errorMessage = useErrorText();
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<{ id: string; lesson?: AdminLesson; courses?: AdminCourse[]; error?: string } | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([learnAdminApi.lesson(id), learnAdminApi.courses()])
      .then(([lesson, courses]) => alive && setData({ id, lesson, courses }))
      .catch((e) => alive && setData({ id, error: errorMessage(e instanceof ApiError ? e.code : "UNKNOWN_ERROR") }));
    return () => {
      alive = false;
    };
  }, [id, errorMessage]);

  if (!data || data.id !== id) return <FullScreenLoader />;
  if (data.error || !data.lesson || !data.courses) return <ErrorAlert>{data.error}</ErrorAlert>;
  return <LessonEditor key={data.lesson.id} initial={data.lesson} courses={data.courses} />;
}
