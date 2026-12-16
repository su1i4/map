import { apiFetch } from "@/shared/api/client";
import type {
  AdminCourse,
  AdminLesson,
  CompleteResult,
  LearnMap,
  LessonData,
  LessonStep,
  StepAnswer,
} from "./types";

export const learnApi = {
  map: () => apiFetch<LearnMap>("/learn"),
  lesson: (slug: string) => apiFetch<LessonData>(`/learn/lessons/${encodeURIComponent(slug)}`),
  saveProgress: (slug: string, stepIndex: number) =>
    apiFetch<void>(`/learn/lessons/${encodeURIComponent(slug)}/progress`, { method: "PUT", body: { stepIndex } }),
  complete: (slug: string, answers: StepAnswer[]) =>
    apiFetch<CompleteResult>(`/learn/lessons/${encodeURIComponent(slug)}/complete`, {
      method: "POST",
      body: { answers },
    }),
};

export interface CourseInput {
  slug: string;
  level: number;
  order: number;
  title: string;
  description?: string;
  published?: boolean;
  premium?: boolean;
}

export interface LessonInput {
  courseId: string;
  slug: string;
  order: number;
  title: string;
  summary?: string;
  xp: number;
  published?: boolean;
  steps: LessonStep[];
}

export const learnAdminApi = {
  courses: () => apiFetch<AdminCourse[]>("/admin/learn/courses"),
  createCourse: (body: CourseInput) => apiFetch<AdminCourse>("/admin/learn/courses", { method: "POST", body }),
  updateCourse: (id: string, body: CourseInput) =>
    apiFetch<AdminCourse>(`/admin/learn/courses/${id}`, { method: "PUT", body }),
  deleteCourse: (id: string) => apiFetch<void>(`/admin/learn/courses/${id}`, { method: "DELETE" }),
  lesson: (id: string) => apiFetch<AdminLesson>(`/admin/learn/lessons/${id}`),
  createLesson: (body: LessonInput) => apiFetch<AdminLesson>("/admin/learn/lessons", { method: "POST", body }),
  updateLesson: (id: string, body: LessonInput) =>
    apiFetch<AdminLesson>(`/admin/learn/lessons/${id}`, { method: "PUT", body }),
  deleteLesson: (id: string) => apiFetch<void>(`/admin/learn/lessons/${id}`, { method: "DELETE" }),
};
