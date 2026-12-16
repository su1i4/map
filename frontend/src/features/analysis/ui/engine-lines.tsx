"use client";

import { formatScore } from "@/shared/lib/chess/eval";
import { formatLine, pvToSan } from "@/shared/lib/chess/san";
import type { SearchLine } from "@/shared/lib/engine/engine";
import { cn } from "@/shared/lib/cn";
import { Spinner } from "@/shared/ui/spinner";

interface Props {
  fen: string;
  lines: SearchLine[];
  engineOn: boolean;
  onToggle: (on: boolean) => void;
  multiPv: number;
  onMultiPv: (n: number) => void;
  engineStatus: "loading" | "ready" | "error";
  terminal: "checkmate" | "stalemate" | "draw" | null;
  maxDepth: number;
  paused: boolean;
  onPlayLine: (uci: string) => void;
  onRestart: () => void;
}

export function EngineLines(props: Props) {
  const { fen, lines, engineOn, terminal, engineStatus } = props;
  const depth = lines[0]?.depth ?? 0;
  const searching = engineOn && engineStatus === "ready" && !terminal && !props.paused && depth < props.maxDepth;

  return (
    <section className="rounded-2xl border border-line bg-card" data-testid="engine-lines">
      <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            className="size-4 accent-brand-600"
            checked={engineOn}
            onChange={(e) => props.onToggle(e.target.checked)}
          />
          Stockfish 19
        </label>
        <div className="flex items-center gap-2 text-xs text-muted">
          {searching && <Spinner className="size-3 text-brand-600" />}
          {engineOn && engineStatus === "ready" && !terminal && <span>глубина {depth}</span>}
          <select
            aria-label="Количество линий"
            className="rounded-md border border-line bg-card px-1 py-0.5 text-xs text-ink"
            value={props.multiPv}
            onChange={(e) => props.onMultiPv(Number(e.target.value))}
          >
            {[1, 2, 3].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? "линия" : "линии"}
              </option>
            ))}
          </select>
        </div>
      </header>

      <div className="min-h-[4.5rem] px-3 py-2 text-sm">
        {engineStatus === "error" ? (
          <p className="text-danger">
            Движок не запустился.{" "}
            <button className="font-semibold underline" onClick={props.onRestart}>
              Перезапустить
            </button>
          </p>
        ) : terminal ? (
          <p className="font-semibold text-ink">
            {terminal === "checkmate" ? "Мат" : terminal === "stalemate" ? "Пат" : "Ничья"}
          </p>
        ) : !engineOn ? (
          <p className="text-muted">Анализ выключен</p>
        ) : props.paused ? (
          <p className="text-muted">Движок занят разбором партии…</p>
        ) : engineStatus === "loading" || lines.length === 0 ? (
          <p className="text-muted">Считаем…</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {lines.map((line) => {
              const sans = pvToSan(fen, line.pv, 10);
              return (
                <li key={line.multipv} className="flex items-start gap-2">
                  <span
                    className={cn(
                      "mt-0.5 min-w-12 rounded-md px-1.5 py-0.5 text-center text-xs font-bold tabular-nums",
                      line.score.type === "mate"
                        ? line.score.value > 0
                          ? "bg-white text-ink ring-1 ring-line"
                          : "bg-ink text-white"
                        : line.score.value >= 0
                          ? "bg-white text-ink ring-1 ring-line"
                          : "bg-ink text-white",
                    )}
                  >
                    {formatScore(line.score)}
                  </span>
                  <button
                    type="button"
                    className="text-left leading-6 text-ink hover:text-brand-700"
                    onClick={() => line.pv[0] && props.onPlayLine(line.pv[0])}
                    title="Сделать первый ход линии"
                  >
                    {formatLine(fen, sans)}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
