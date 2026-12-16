import { describe, expect, it } from "vitest";
import { nextText, plural } from "../ui/result-note";
import { parseBoard } from "@/shared/ui/chess/fen-thumb";

describe("повтор ошибок: тексты", () => {
  it("склонение", () => {
    expect(plural(1, "день", "дня", "дней")).toBe("день");
    expect(plural(3, "день", "дня", "дней")).toBe("дня");
    expect(plural(11, "день", "дня", "дней")).toBe("дней");
    expect(plural(22, "день", "дня", "дней")).toBe("дня");
    expect(plural(25, "день", "дня", "дней")).toBe("дней");
  });
  it("когда вернётся карточка", () => {
    expect(nextText({ status: "active", intervalDays: 0 })).toBe("Повторим ещё раз сегодня");
    expect(nextText({ status: "active", intervalDays: 3 })).toBe("Следующий повтор через 3 дня");
    expect(nextText({ status: "mastered", intervalDays: 60 })).toMatch(/Выучено/);
  });
});

describe("миниатюра позиции", () => {
  it("разбирает FEN в 8×8", () => {
    const b = parseBoard("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1");
    expect(b).toHaveLength(8);
    expect(b.every((r) => r.length === 8)).toBe(true);
    expect(b[0][4]).toBe("k");
    expect(b[4][4]).toBe("P");
    expect(b[6][4]).toBeNull();
  });
});
