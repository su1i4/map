"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { learnAdminApi } from "@/entities/lesson/api";
import type { AdminCourse } from "@/entities/lesson/types";
import { ApiError } from "@/shared/api/errors";
import { cn } from "@/shared/lib/cn";
import { useErrorText } from "@/shared/lib/messages";
import { Button } from "@/shared/ui/button";
import { ErrorAlert } from "@/shared/ui/alert";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { newStep } from "../model/step-templates";
import { Field, TextInput } from "./fields";

export function CoursesAdmin() {
  const errorMessage = useErrorText();
  const router = useRouter();
  const [courses, setCourses] = useState<AdminCourse[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ slug: "", title: "", level: 0 });

  const load = useCallback(async () => {
    try {
      setCourses(await learnAdminApi.courses());
    } catch (e) {
      setError(errorMessage(e instanceof ApiError ? e.code : "UNKNOWN_ERROR"));
    }
  }, [errorMessage]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const fail = (e: unknown) => setError(errorMessage(e instanceof ApiError ? (e.fieldErrors.slug?.[0] ?? e.code) : "UNKNOWN_ERROR"));

  const createCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await learnAdminApi.createCourse({ ...form, order: (courses?.length ?? 0) + 1, published: false });
      setForm({ slug: "", title: "", level: 0 });
      await load();
    } catch (err) {
      fail(err);
    }
  };

  const addLesson = async (course: AdminCourse) => {
    const slug = window.prompt("Адрес нового урока (латиница и дефисы), например: knight-fork");
    if (!slug) return;
    setError(null);
    try {
      const l = await learnAdminApi.createLesson({
        courseId: course.id,
        slug: slug.trim(),
        order: course.lessons.length + 1,
        title: "Новый урок",
        xp: 10,
        published: false,
        steps: [newStep("theory")],
      });
      router.push(`/admin/learn/${l.id}`);
    } catch (err) {
      fail(err);
    }
  };

  /** Только поля курса: сервер отвергает лишние (id, lessons) */
  const courseInput = (c: AdminCourse) => ({
    slug: c.slug,
    level: c.level,
    order: c.order,
    title: c.title,
    description: c.description,
    published: c.published,
    premium: c.premium,
  });

  const togglePremium = async (c: AdminCourse) => {
    try {
      await learnAdminApi.updateCourse(c.id, { ...courseInput(c), premium: !c.premium });
      await load();
    } catch (err) {
      fail(err);
    }
  };

  const togglePublish = async (c: AdminCourse) => {
    try {
      await learnAdminApi.updateCourse(c.id, { ...courseInput(c), published: !c.published });
      await load();
    } catch (err) {
      fail(err);
    }
  };

  if (!courses && !error) return <FullScreenLoader />;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Уроки · админка</h1>
        <p className="mt-1 text-sm text-muted">Курсы и уроки. Неопубликованные ученики не видят.</p>
      </div>
      {error && <ErrorAlert>{error}</ErrorAlert>}

      {courses?.map((c) => (
        <section key={c.id} className="rounded-2xl border border-line bg-card" data-testid="admin-course">
          <header className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
            <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-semibold text-muted">Уровень {c.level}</span>
            <h2 className="flex-1 font-semibold text-ink">{c.title}</h2>
            <span className="font-mono text-xs text-muted">{c.slug}</span>
            <button
              className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", c.published ? "bg-brand-100 text-brand-700" : "bg-gold/20 text-ink")}
              onClick={() => void togglePublish(c)}
              title="Переключить публикацию"
            >
              {c.published ? "Опубликован" : "Черновик"}
            </button>
            <button
              className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                c.premium ? "bg-gold/30 text-ink" : "bg-paper text-muted",
              )}
              onClick={() => void togglePremium(c)}
              title="Переключить: курс только для Premium"
              data-testid="toggle-premium"
            >
              {c.premium ? "👑 Premium" : "Бесплатный"}
            </button>
          </header>
          <ul className="divide-y divide-line">
            {c.lessons.map((l) => (
              <li key={l.id}>
                <Link href={`/admin/learn/${l.id}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-brand-50">
                  <span className="w-6 text-right text-xs text-muted">{l.order}</span>
                  <span className="flex-1 font-medium text-ink">{l.title}</span>
                  <span className="font-mono text-xs text-muted">{l.slug}</span>
                  <span className="text-xs text-muted">{l.steps} шаг.</span>
                  {!l.published && <span className="rounded-full bg-gold/20 px-2 text-xs">черновик</span>}
                </Link>
              </li>
            ))}
          </ul>
          <div className="px-4 py-2">
            <Button variant="ghost" className="h-8 text-xs" onClick={() => void addLesson(c)}>
              + Урок
            </Button>
          </div>
        </section>
      ))}

      <form onSubmit={createCourse} className="grid gap-3 rounded-2xl border border-dashed border-line p-4 sm:grid-cols-[1fr_1fr_120px_auto]">
        <Field label="Новый курс: название">
          <TextInput value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
        </Field>
        <Field label="Адрес (slug)">
          <TextInput value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} required />
        </Field>
        <Field label="Уровень 0–6">
          <TextInput type="number" min={0} max={6} value={form.level} onChange={(e) => setForm({ ...form, level: Number(e.target.value) })} />
        </Field>
        <Button type="submit" className="h-10 self-end text-sm">
          Создать
        </Button>
      </form>
    </div>
  );
}
