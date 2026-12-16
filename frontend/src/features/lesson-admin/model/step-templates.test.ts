import { describe, expect, it } from "vitest";
import { STEP_TYPE_NAMES, type StepType } from "@/entities/lesson/types";
import { formatArrows, newStep, parseArrows } from "./step-templates";

describe("шаблоны шагов админки", () => {
  it("у каждого типа есть шаблон без пустых обязательных полей", () => {
    for (const t of Object.keys(STEP_TYPE_NAMES) as StepType[]) {
      const step = newStep(t);
      expect(step.type).toBe(t);
      // пустые строки сервер отклоняет — в шаблонах их быть не должно
      for (const [k, v] of Object.entries(step)) {
        expect({ t, k, empty: v === "" }).toEqual({ t, k, empty: false });
      }
    }
  });
  it("стрелки: разбор и обратно", () => {
    expect(parseArrows("e2-e4, g1f3; мусор")).toEqual([
      { from: "e2", to: "e4" },
      { from: "g1", to: "f3" },
    ]);
    expect(formatArrows([{ from: "e2", to: "e4" }])).toBe("e2-e4");
  });
});
