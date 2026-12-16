"use client";

import { Chess } from "chess.js";
import { useMemo, useState } from "react";
import type { LessonStep } from "@/entities/lesson/types";
import { putPiece } from "@/shared/lib/chess/placement";
import { START_FEN, validatePosition } from "@/shared/lib/chess/position";
import { Button } from "@/shared/ui/button";
import { ChessBoard, type BoardMove } from "@/shared/ui/chess/chess-board";
import { formatArrows, parseArrows } from "../model/step-templates";
import { Field, Select, TextArea, TextInput } from "./fields";

interface Props {
  step: LessonStep;
  onChange: (step: LessonStep) => void;
}

const PIECES = ["wK", "wQ", "wR", "wB", "wN", "wP", "bK", "bQ", "bR", "bB", "bN", "bP"];

/** Визуальный редактор одного шага: поля формы + доска для позиции, ходов и полей. */
export function StepEditor({ step, onChange }: Props) {
  const [json, setJson] = useState<string | null>(null);
  const [jsonError, setJsonError] = useState<string | null>(null);
  const set = (patch: Partial<LessonStep>) => onChange({ ...step, ...patch } as LessonStep);

  if (json !== null) {
    return (
      <div className="flex flex-col gap-2">
        <TextArea rows={14} value={json} onChange={(e) => setJson(e.target.value)} className="font-mono text-xs" />
        {jsonError && <p className="text-sm text-danger">{jsonError}</p>}
        <div className="flex gap-2">
          <Button
            className="h-9 text-sm"
            onClick={() => {
              try {
                const parsed = JSON.parse(json) as LessonStep;
                if (!parsed || typeof parsed !== "object" || !("type" in parsed)) throw new Error("Нужен объект с полем type");
                onChange(parsed);
                setJson(null);
                setJsonError(null);
              } catch (e) {
                setJsonError(e instanceof Error ? e.message : "Неверный JSON");
              }
            }}
          >
            Применить JSON
          </Button>
          <Button variant="ghost" className="h-9 text-sm" onClick={() => setJson(null)}>
            Отмена
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {step.type === "theory" && (
        <Field label="Заголовок (необязательно)">
          <TextInput value={step.title ?? ""} onChange={(e) => set({ title: e.target.value || undefined })} />
        </Field>
      )}
      {"text" in step && (
        <Field label={step.type === "theory" ? "Текст" : "Задание"} hint="Пустая строка — новый абзац">
          <TextArea rows={step.type === "theory" ? 5 : 2} value={step.text ?? ""} onChange={(e) => set({ text: e.target.value })} />
        </Field>
      )}
      {step.type === "choice" && <ChoiceFields step={step} onChange={onChange} />}

      {(step.type !== "choice" || step.fen !== undefined) && (
        <FenField
          fen={"fen" in step ? step.fen : undefined}
          optional={step.type === "theory" || step.type === "choice"}
          loose={step.type === "placePiece"}
          onChange={(fen) => {
            // при смене позиции ходы/поля, привязанные к ней, сбрасываем
            const reset: Partial<LessonStep> =
              step.type === "findMove" ? { solution: [] } : step.type === "demo" ? { moves: [], comments: [] } : {};
            set({ fen, ...reset } as Partial<LessonStep>);
          }}
        />
      )}
      {step.type === "choice" && step.fen === undefined && (
        <Button variant="ghost" className="h-8 self-start text-xs" onClick={() => set({ fen: START_FEN })}>
          + Добавить доску
        </Button>
      )}

      {(step.type === "findMove" || step.type === "demo") && <MovesRecorder step={step} onChange={onChange} />}
      {(step.type === "clickSquares" || step.type === "placePiece" || (step.type === "theory" && step.fen)) && (
        <SquaresPicker step={step} onChange={onChange} />
      )}

      {step.type === "theory" && step.fen && (
        <Field label="Стрелки" hint="Например: e2-e4, g1-f3">
          <TextInput defaultValue={formatArrows(step.arrows)} onBlur={(e) => set({ arrows: parseArrows(e.target.value) })} />
        </Field>
      )}
      {step.type === "playOut" && (
        <div className="grid grid-cols-3 gap-3">
          <Field label="Цель">
            <Select value={step.goal} onChange={(e) => set({ goal: e.target.value as "mate" | "promote" })}>
              <option value="mate">Мат</option>
              <option value="promote">Превращение пешки</option>
            </Select>
          </Field>
          <Field label="Ходов на решение">
            <TextInput type="number" min={1} max={60} value={step.maxMoves} onChange={(e) => set({ maxMoves: Number(e.target.value) })} />
          </Field>
          <Field label="Сила движка (1–10)">
            <TextInput type="number" min={1} max={10} value={step.engineLevel} onChange={(e) => set({ engineLevel: Number(e.target.value) })} />
          </Field>
        </div>
      )}
      {step.type === "findMove" && (
        <Field label="Подсказка (необязательно)">
          <TextInput value={step.hint ?? ""} onChange={(e) => set({ hint: e.target.value || undefined })} />
        </Field>
      )}
      {"explanation" in step || step.type === "findMove" || step.type === "choice" || step.type === "clickSquares" || step.type === "placePiece" ? (
        <Field label="Пояснение после ответа (необязательно)">
          <TextInput
            value={("explanation" in step && step.explanation) || ""}
            onChange={(e) => set({ explanation: e.target.value || undefined } as Partial<LessonStep>)}
          />
        </Field>
      ) : null}
      <Button variant="ghost" className="h-8 self-start text-xs" onClick={() => setJson(JSON.stringify(step, null, 2))}>
        {"{ }"} Редактировать как JSON
      </Button>
    </div>
  );
}

function FenField({
  fen,
  optional,
  loose,
  onChange,
}: {
  fen: string | undefined;
  optional: boolean;
  loose: boolean;
  onChange: (fen: string | undefined) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const check = fen && !loose ? validatePosition(fen) : null;
  return (
    <Field label="Позиция (FEN)" hint={loose ? "Можно без королей — это учебная расстановка" : "Скопируйте из редактора позиций"}>
      <div className="flex gap-2">
        <TextInput
          className="min-w-0 flex-1 font-mono text-xs"
          value={draft ?? fen ?? ""}
          placeholder={optional ? "без доски" : START_FEN}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (draft === null) return;
            const v = draft.trim();
            setDraft(null);
            if (!v && optional) return onChange(undefined);
            if (v) onChange(v);
          }}
        />
        <Button variant="secondary" className="h-9 px-3 text-xs" onClick={() => onChange(START_FEN)}>
          Начальная
        </Button>
        {optional && fen && (
          <Button variant="ghost" className="h-9 px-3 text-xs" onClick={() => onChange(undefined)}>
            Убрать
          </Button>
        )}
      </div>
      {check && !check.ok && <span className="text-xs text-danger">{check.error}</span>}
    </Field>
  );
}

/** Ходы записываются прямо на доске: для «найди ход» — решение (ход, ответ, ход…), для демо — показ. */
function MovesRecorder({
  step,
  onChange,
}: {
  step: Extract<LessonStep, { type: "findMove" | "demo" }>;
  onChange: (s: LessonStep) => void;
}) {
  const moves = step.type === "findMove" ? step.solution : step.moves;
  const position = useMemo(() => {
    try {
      const chess = new Chess(step.fen);
      const sans: string[] = [];
      for (const m of moves) sans.push(chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }).san);
      return { fen: chess.fen(), sans, ok: true };
    } catch {
      return { fen: step.fen, sans: [], ok: false };
    }
  }, [step.fen, moves]);

  const update = (next: string[]) => {
    if (step.type === "findMove") onChange({ ...step, solution: next });
    else onChange({ ...step, moves: next, comments: next.map((_, i) => step.comments?.[i] ?? "") });
  };
  const onMove = (m: BoardMove) => {
    update([...moves, m.from + m.to + (m.promotion ?? "")]);
    return true;
  };

  return (
    <div className="grid gap-3 md:grid-cols-[260px_1fr]">
      <div>
        <ChessBoard fen={position.ok ? position.fen : START_FEN} movable={position.ok ? "both" : "none"} onMove={onMove} id="admin-moves" />
      </div>
      <div className="flex flex-col gap-2 text-sm">
        <span className="font-medium text-ink">
          {step.type === "findMove" ? "Решение: ход ученика, ответ соперника, ход ученика…" : "Ходы показа"}
        </span>
        {!position.ok && <span className="text-danger">Позиция или ходы некорректны</span>}
        <ol className="flex flex-col gap-1" data-testid="recorded-moves">
          {position.sans.map((san, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="w-6 text-right text-xs text-muted">{i + 1}.</span>
              <span className={i % 2 === 0 || step.type === "demo" ? "font-semibold text-ink" : "text-muted"}>{san}</span>
              {step.type === "findMove" && <span className="text-xs text-muted">{i % 2 === 0 ? "ученик" : "соперник"}</span>}
              {step.type === "demo" && (
                <TextInput
                  className="min-w-0 flex-1 py-1 text-xs"
                  placeholder="комментарий к ходу"
                  value={step.comments?.[i] ?? ""}
                  onChange={(e) => {
                    const comments = moves.map((_, j) => (j === i ? e.target.value : (step.comments?.[j] ?? "")));
                    onChange({ ...step, comments });
                  }}
                />
              )}
            </li>
          ))}
        </ol>
        <p className="text-xs text-muted">Делайте ходы на доске — они добавляются в список.</p>
        <div className="flex gap-2">
          <Button variant="secondary" className="h-8 text-xs" onClick={() => update(moves.slice(0, -1))} disabled={!moves.length}>
            Убрать последний
          </Button>
          <Button variant="ghost" className="h-8 text-xs" onClick={() => update([])} disabled={!moves.length}>
            Очистить
          </Button>
        </div>
        {step.type === "findMove" && moves.length % 2 === 0 && moves.length > 0 && (
          <p className="text-xs text-danger">Решение должно заканчиваться ходом ученика</p>
        )}
      </div>
    </div>
  );
}

/** Отметка полей кликом: ответ для «отметь поля», варианты для «поставь фигуру», подсветка в теории. */
function SquaresPicker({
  step,
  onChange,
}: {
  step: Extract<LessonStep, { type: "clickSquares" | "placePiece" | "theory" }>;
  onChange: (s: LessonStep) => void;
}) {
  const squares = step.type === "theory" ? (step.highlights ?? []) : step.squares;
  const toggle = (sq: string) => {
    const next = squares.includes(sq) ? squares.filter((s) => s !== sq) : [...squares, sq];
    if (step.type === "theory") onChange({ ...step, highlights: next });
    else onChange({ ...step, squares: next });
  };
  const fen = step.fen ?? START_FEN;
  const shown = step.type === "placePiece" && squares[0] ? putPiece(fen, squares[0], step.piece) : fen;
  const color = step.type === "theory" ? "rgba(199,154,58,.55)" : "rgba(37,99,235,.5)";
  const label =
    step.type === "clickSquares"
      ? "Правильные поля (нажимайте на доску)"
      : step.type === "placePiece"
        ? "Поля, куда можно поставить фигуру (любое засчитается)"
        : "Подсветка полей";
  return (
    <div className="grid gap-3 md:grid-cols-[260px_1fr]">
      <ChessBoard
        fen={shown}
        movable="none"
        onSquareClick={toggle}
        highlights={Object.fromEntries(squares.map((s) => [s, color]))}
        id="admin-squares"
      />
      <div className="flex flex-col gap-2 text-sm">
        <span className="font-medium text-ink">{label}</span>
        <span className="text-muted" data-testid="picked-squares">
          {squares.length ? squares.join(", ") : "ничего не отмечено"}
        </span>
        {step.type === "placePiece" && (
          <Field label="Фигура">
            <Select value={step.piece} onChange={(e) => onChange({ ...step, piece: e.target.value })}>
              {PIECES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </div>
    </div>
  );
}

function ChoiceFields({
  step,
  onChange,
}: {
  step: Extract<LessonStep, { type: "choice" }>;
  onChange: (s: LessonStep) => void;
}) {
  return (
    <>
      <Field label="Вопрос">
        <TextArea rows={2} value={step.question} onChange={(e) => onChange({ ...step, question: e.target.value })} />
      </Field>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-ink">Варианты (отметьте правильный)</span>
        {step.options.map((o, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              type="radio"
              className="size-4 accent-brand-600"
              checked={step.correct === i}
              onChange={() => onChange({ ...step, correct: i })}
              aria-label={`Правильный вариант ${i + 1}`}
            />
            <TextInput
              className="min-w-0 flex-1"
              value={o}
              onChange={(e) => onChange({ ...step, options: step.options.map((x, j) => (j === i ? e.target.value : x)) })}
            />
            <Button
              variant="ghost"
              className="h-8 px-2 text-xs"
              disabled={step.options.length <= 2}
              onClick={() =>
                onChange({
                  ...step,
                  options: step.options.filter((_, j) => j !== i),
                  correct: step.correct === i ? 0 : step.correct > i ? step.correct - 1 : step.correct,
                })
              }
            >
              ✕
            </Button>
          </div>
        ))}
        <Button
          variant="ghost"
          className="h-8 self-start text-xs"
          disabled={step.options.length >= 6}
          onClick={() => onChange({ ...step, options: [...step.options, `Вариант ${step.options.length + 1}`] })}
        >
          + Вариант
        </Button>
      </div>
    </>
  );
}
