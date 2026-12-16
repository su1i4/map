"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { notifyProgress, onboardingApi, type OnboardingState, type PlacementResult } from "@/entities/progress/api";
import type { StartedPuzzle } from "@/entities/puzzle/api";
import { TrainerView, usePuzzleTrainer } from "@/features/puzzle-trainer";
import { ApiError } from "@/shared/api/errors";
import { errorMessage } from "@/shared/lib/messages";
import { safeRedirectPath } from "@/shared/lib/safe-redirect";
import { Button } from "@/shared/ui/button";
import { ErrorAlert } from "@/shared/ui/alert";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";

type View = { kind: "choose" } | { kind: "test"; resume: boolean } | { kind: "result"; result: PlacementResult };

export function OnboardingPage() {
  const router = useRouter();
  const next = safeRedirectPath(useSearchParams().get("next"), "/learn");
  const [state, setState] = useState<OnboardingState | null>(null);
  const [view, setView] = useState<View>({ kind: "choose" });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    onboardingApi
      .state()
      .then((s) => alive && setState(s))
      .catch((e) => alive && setError(errorMessage(e instanceof ApiError ? e.code : "UNKNOWN_ERROR")));
    return () => {
      alive = false;
    };
  }, []);

  const choose = async (path: "beginner" | "knows_rules" | "skip") => {
    setBusy(path);
    setError(null);
    try {
      await onboardingApi.choose(path);
      router.replace(path === "skip" ? safeRedirectPath(next, "/dashboard") : "/learn");
    } catch (e) {
      setError(errorMessage(e instanceof ApiError ? e.code : "UNKNOWN_ERROR"));
      setBusy(null);
    }
  };

  if (!state && !error) return <FullScreenLoader />;

  if (view.kind === "test") {
    return <PlacementTest resume={view.resume} onDone={(result) => setView({ kind: "result", result })} />;
  }
  if (view.kind === "result") {
    return <ResultView result={view.result} next={next} />;
  }

  const activeTest = state?.test?.status === "active" && state.test.step > 0;
  const lastResult = state?.test?.result ?? null;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 py-4" data-testid="onboarding">
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-tight text-ink">С чего начнём?</h1>
        <p className="mt-2 text-muted">
          Подберём программу под ваш уровень. Это можно поменять в любой момент — все уроки останутся доступны по порядку.
        </p>
      </div>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Choice
          icon="🌱"
          title="Я только начинаю"
          text="Начнём с доски, ходов фигур и правил"
          onClick={() => void choose("beginner")}
          loading={busy === "beginner"}
          testId="path-beginner"
        />
        <Choice
          icon="♟️"
          title="Знаю, как ходят фигуры"
          text="Пропустим знакомство и начнём с первых матов и безопасности"
          onClick={() => void choose("knows_rules")}
          loading={busy === "knows_rules"}
          testId="path-rules"
        />
        <Choice
          icon="🎯"
          title="Проверить уровень"
          text="8 задач, сложность подстраивается под вас. Около 5 минут"
          onClick={() => setView({ kind: "test", resume: false })}
          testId="path-test"
          accent
        />
      </div>
      {activeTest && (
        <p className="text-center text-sm text-muted">
          Вы начали тест и прошли {state!.test!.step} из {state!.test!.total}.{" "}
          <button className="font-semibold text-brand-600 hover:underline" onClick={() => setView({ kind: "test", resume: true })}>
            Продолжить
          </button>
        </p>
      )}
      {lastResult && (
        <p className="text-center text-sm text-muted">
          Прошлый результат теста: {lastResult.levelTitle} (≈{lastResult.estimate})
        </p>
      )}
      <div className="text-center">
        <button className="text-sm font-medium text-muted hover:text-ink" onClick={() => void choose("skip")} data-testid="path-skip">
          Пропустить
        </button>
      </div>
    </div>
  );
}

function Choice({
  icon,
  title,
  text,
  onClick,
  loading,
  testId,
  accent,
}: {
  icon: string;
  title: string;
  text: string;
  onClick: () => void;
  loading?: boolean;
  testId: string;
  accent?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      data-testid={testId}
      className={
        "flex h-full flex-col items-start gap-2 rounded-2xl border p-5 text-left transition hover:-translate-y-0.5 hover:shadow-md disabled:opacity-60 " +
        (accent ? "border-brand-500 bg-brand-50" : "border-line bg-card hover:border-brand-500")
      }
    >
      <span className="text-3xl" aria-hidden>
        {icon}
      </span>
      <span className="text-lg font-semibold text-ink">{title}</span>
      <span className="text-sm text-muted">{text}</span>
      {loading && <span className="text-xs text-muted">Сохраняем…</span>}
    </button>
  );
}

function PlacementTest({ resume, onDone }: { resume: boolean; onDone: (r: PlacementResult) => void }) {
  const first = useRef(true);
  const [step, setStep] = useState<{ step: number; total: number } | null>(null);
  const [result, setResult] = useState<PlacementResult | null>(null);

  // Повторный вызов загрузчика, пока первый не завершился (двойной эффект в dev), получает тот же запрос:
  // иначе второй запрос засчитал бы только что выданную задачу как брошенную.
  const inflight = useRef<Promise<StartedPuzzle | null> | null>(null);
  const t = usePuzzleTrainer({ kind: "custom", key: "placement" }, () => {
    if (inflight.current) return inflight.current;
    const call = first.current && !resume ? onboardingApi.start() : onboardingApi.next();
    first.current = false;
    inflight.current = call
      .then((res) => {
        if (res.done) {
          setResult(res.result);
          return null;
        }
        setStep({ step: res.step, total: res.total });
        return res.started;
      })
      .finally(() => {
        inflight.current = null;
      });
    return inflight.current;
  });

  useEffect(() => {
    if (result) {
      notifyProgress();
      onDone(result);
    }
  }, [result, onDone]);

  return (
    <div className="flex flex-col gap-4" data-testid="placement-test">
      {step && (
        <div className="flex items-center gap-3">
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-brand-600 transition-[width] duration-300"
              style={{ width: `${((step.step - 1) / step.total) * 100}%` }}
            />
          </div>
          <span className="text-sm tabular-nums text-muted" data-testid="placement-step">
            Задача {step.step} из {step.total}
          </span>
        </div>
      )}
      <TrainerView
        t={t}
        title="Тест уровня"
        backHref="/onboarding"
        testMode
        nextLabel={step && step.step >= step.total ? "Узнать результат →" : "Следующая →"}
        emptyView={<FullScreenLoader />}
      />
    </div>
  );
}

function ResultView({ result, next }: { result: PlacementResult; next: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-10 text-center" data-testid="placement-result">
      <div className="text-6xl" aria-hidden>
        🏅
      </div>
      <h1 className="text-2xl font-bold text-ink">Ваш уровень: {result.levelTitle}</h1>
      <p className="text-muted">
        Решено {result.solved} из {result.total}. Стартовый рейтинг задач ≈{" "}
        <span className="font-semibold text-ink" data-testid="placement-estimate">
          {result.estimate}
        </span>
        . Уроки предыдущих уровней открыты — можно повторить их в любом порядке.
      </p>
      <div className="mt-2 flex w-full flex-col gap-2">
        <Link
          href="/learn"
          className="inline-flex h-12 items-center justify-center rounded-xl bg-brand-600 font-semibold text-white hover:bg-brand-700"
        >
          К обучению
        </Link>
        <Link
          href="/puzzles"
          className="inline-flex h-12 items-center justify-center rounded-xl border border-line bg-card font-semibold text-ink hover:bg-brand-50"
        >
          К задачам
        </Link>
        {next !== "/learn" && next !== "/dashboard" && (
          <Link href={next} className="text-sm font-medium text-muted hover:text-ink">
            Продолжить, куда шли
          </Link>
        )}
        <Button variant="ghost" onClick={() => location.reload()}>
          Пройти заново
        </Button>
      </div>
    </div>
  );
}
