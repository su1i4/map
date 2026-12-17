"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { UpgradeNotice } from "@/entities/billing/ui/upgrade-notice";
import { learnApi } from "@/entities/lesson/api";
import type { LessonData } from "@/entities/lesson/types";
import { FavoriteButton } from "@/features/favorite-toggle";
import { LessonPlayer } from "@/features/lesson-player";
import { ApiError } from "@/shared/api/errors";
import { useErrorText } from "@/shared/lib/messages";
import { ErrorAlert } from "@/shared/ui/alert";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";

export function LessonPage() {
  const { slug } = useParams<{ slug: string }>();
  const t = useTranslations("learn");
  const errText = useErrorText();
  const [state, setState] = useState<{ slug: string; lesson?: LessonData; error?: string; code?: string } | null>(null);

  useEffect(() => {
    let alive = true;
    learnApi
      .lesson(slug)
      .then((lesson) => alive && setState({ slug, lesson }))
      .catch((e) => {
        const code = e instanceof ApiError ? e.code : "UNKNOWN_ERROR";
        if (alive) setState({ slug, error: code, code });
      });
    return () => {
      alive = false;
    };
  }, [slug]);

  if (!state || state.slug !== slug) return <FullScreenLoader />;
  if (state.error || !state.lesson) {
    return (
      <div className="mx-auto max-w-md py-10">
        {state.code === "PREMIUM_REQUIRED" ? (
          <UpgradeNotice title={t("premiumTitle")} text={t("premiumText")} />
        ) : (
          <ErrorAlert>{errText(state.error ?? "UNKNOWN_ERROR")}</ErrorAlert>
        )}
        <Link href="/learn" className="mt-4 inline-block font-semibold text-brand-600 hover:underline">
          {t("backToMap")}
        </Link>
      </div>
    );
  }
  const l = state.lesson;
  return (
    <LessonPlayer
      key={l.slug}
      headerExtra={<FavoriteButton kind="lesson" refId={l.id} compact />}
      lesson={{
        slug: l.slug,
        title: l.title,
        steps: l.steps,
        xp: l.xp,
        startStep: l.progress.status === "in_progress" ? l.progress.stepIndex : 0,
        nextLesson: l.nextLesson,
      }}
    />
  );
}
