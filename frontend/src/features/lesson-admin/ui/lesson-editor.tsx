"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { learnAdminApi } from "@/entities/lesson/api";
import { STEP_TYPE_NAMES, type AdminCourse, type AdminLesson, type LessonStep, type StepType } from "@/entities/lesson/types";
import { LessonPlayer } from "@/features/lesson-player";
import { ApiError } from "@/shared/api/errors";
import { cn } from "@/shared/lib/cn";
import { useErrorText } from "@/shared/lib/messages";
import { Button } from "@/shared/ui/button";
import { ErrorAlert } from "@/shared/ui/alert";
import { useToast } from "@/shared/ui/toast";
import { newStep, stepSummary } from "../model/step-templates";
import { Field, Select, TextInput } from "./fields";
import { StepEditor } from "./step-editor";

interface Props {
  initial: AdminLesson;
  courses: AdminCourse[];
}

export function LessonEditor({ initial, courses }: Props) {
  const errorMessage = useErrorText();
  const router = useRouter();
  const [lesson, setLesson] = useState(initial);
  const [open, setOpen] = useState<number | null>(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ text: string; step: number | null } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState(false);
  const [addType, setAddType] = useState<StepType>("theory");
  const toast = useToast();

  const patch = (p: Partial<AdminLesson>) => {
    setLesson((l) => ({ ...l, ...p }));
    setDirty(true);
  };
  const setSteps = (fn: (s: LessonStep[]) => LessonStep[]) => {
    setLesson((l) => ({ ...l, steps: fn(l.steps) }));
    setDirty(true);
  };
  const move = (i: number, d: -1 | 1) =>
    setSteps((s) => {
      const j = i + d;
      if (j < 0 || j >= s.length) return s;
      const n = [...s];
      [n[i], n[j]] = [n[j], n[i]];
      setOpen(j);
      return n;
    });

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const saved = await learnAdminApi.updateLesson(lesson.id, {
        courseId: lesson.courseId,
        slug: lesson.slug,
        order: lesson.order,
        title: lesson.title,
        summary: lesson.summary,
        xp: lesson.xp,
        published: lesson.published,
        steps: lesson.steps,
      });
      setLesson(saved);
      setDirty(false);
      toast.show("Урок сохранён");
    } catch (e) {
      if (e instanceof ApiError && e.code === "INVALID_STEPS") {
        const step = typeof e.details.stepIndex === "number" ? e.details.stepIndex : null;
        setError({ text: `Шаг ${step !== null && step >= 0 ? step + 1 : ""}: ${String(e.details.error ?? "")}`, step });
        if (step !== null && step >= 0) setOpen(step);
      } else {
        setError({ text: errorMessage(e instanceof ApiError ? e.code : "UNKNOWN_ERROR"), step: null });
      }
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Удалить урок «${lesson.title}»?`)) return;
    await learnAdminApi.deleteLesson(lesson.id);
    router.replace("/admin/learn");
  };

  if (preview) {
    return (
      <LessonPlayer
        mode="preview"
        lesson={{ slug: lesson.slug, title: lesson.title, steps: lesson.steps, xp: lesson.xp }}
        onExit={() => setPreview(false)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/learn" className="text-sm font-medium text-muted hover:text-ink">
          ← Все уроки
        </Link>
        <div className="flex gap-2">
          <Button variant="secondary" className="h-10 text-sm" onClick={() => setPreview(true)}>
            ▶ Предпросмотр
          </Button>
          <Button className="h-10 text-sm" onClick={() => void save()} loading={saving} data-testid="save-lesson">
            {dirty ? "Сохранить*" : "Сохранить"}
          </Button>
        </div>
      </div>

      {error && <ErrorAlert>{error.text}</ErrorAlert>}

      <section className="grid gap-3 rounded-2xl border border-line bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Название">
          <TextInput value={lesson.title} onChange={(e) => patch({ title: e.target.value })} data-testid="lesson-title" />
        </Field>
        <Field label="Адрес (slug)" hint="латиница и дефисы">
          <TextInput value={lesson.slug} onChange={(e) => patch({ slug: e.target.value })} />
        </Field>
        <Field label="Курс">
          <Select value={lesson.courseId} onChange={(e) => patch({ courseId: e.target.value })}>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.level}. {c.title}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Порядок">
            <TextInput type="number" value={lesson.order} onChange={(e) => patch({ order: Number(e.target.value) })} />
          </Field>
          <Field label="XP">
            <TextInput type="number" value={lesson.xp} onChange={(e) => patch({ xp: Number(e.target.value) })} />
          </Field>
        </div>
        <Field label="Краткое описание">
          <TextInput value={lesson.summary} onChange={(e) => patch({ summary: e.target.value })} />
        </Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium text-ink">
          <input
            type="checkbox"
            className="size-4 accent-brand-600"
            checked={lesson.published}
            onChange={(e) => patch({ published: e.target.checked })}
            data-testid="lesson-published"
          />
          Опубликован
        </label>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-ink">Шаги ({lesson.steps.length})</h2>
        {lesson.steps.map((step, i) => (
          <div
            key={i}
            className={cn(
              "rounded-2xl border bg-card",
              error?.step === i ? "border-danger" : "border-line",
            )}
            data-testid="step-card"
          >
            <div className="flex items-center gap-3 px-4 py-3">
              <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setOpen(open === i ? null : i)}>
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-paper text-xs font-bold text-muted">
                  {i + 1}
                </span>
                <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
                  {STEP_TYPE_NAMES[step.type]}
                </span>
                <span className="truncate text-sm text-muted">{stepSummary(step)}</span>
              </button>
              <div className="flex shrink-0 gap-1">
                <Button variant="ghost" className="h-8 px-2 text-xs" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Выше">
                  ↑
                </Button>
                <Button variant="ghost" className="h-8 px-2 text-xs" onClick={() => move(i, 1)} disabled={i === lesson.steps.length - 1} aria-label="Ниже">
                  ↓
                </Button>
                <Button
                  variant="ghost"
                  className="h-8 px-2 text-xs"
                  aria-label="Удалить шаг"
                  disabled={lesson.steps.length <= 1}
                  onClick={() => {
                    setSteps((s) => s.filter((_, j) => j !== i));
                    setOpen(null);
                  }}
                >
                  ✕
                </Button>
              </div>
            </div>
            {open === i && (
              <div className="border-t border-line p-4">
                <StepEditor step={step} onChange={(s) => setSteps((all) => all.map((x, j) => (j === i ? s : x)))} />
              </div>
            )}
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-2">
          <Select value={addType} onChange={(e) => setAddType(e.target.value as StepType)} aria-label="Тип нового шага">
            {(Object.keys(STEP_TYPE_NAMES) as StepType[]).map((t) => (
              <option key={t} value={t}>
                {STEP_TYPE_NAMES[t]}
              </option>
            ))}
          </Select>
          <Button
            variant="secondary"
            className="h-9 text-sm"
            onClick={() => {
              setSteps((s) => [...s, newStep(addType)]);
              setOpen(lesson.steps.length);
            }}
            data-testid="add-step"
          >
            + Добавить шаг
          </Button>
        </div>
      </section>

      <div className="flex justify-end border-t border-line pt-4">
        <Button variant="ghost" className="h-9 text-sm text-danger" onClick={() => void remove()}>
          Удалить урок
        </Button>
      </div>
      {toast.node}
    </div>
  );
}
