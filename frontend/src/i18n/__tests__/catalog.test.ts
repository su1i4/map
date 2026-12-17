import { IntlMessageFormat } from "intl-messageformat";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { parseBoard } from "@/shared/ui/chess/fen-thumb";
import { catalog } from "../catalog";
import type { Catalog, Tri } from "../catalog/types";
import { LOCALES } from "../config";
import { messagesFor } from "../messages";

function leaves(c: Catalog, prefix = ""): [string, Tri][] {
  return Object.entries(c).flatMap(([k, v]) =>
    Array.isArray(v) ? [[`${prefix}${k}`, v as Tri] as [string, Tri]] : leaves(v as Catalog, `${prefix}${k}.`),
  );
}

const ALL = leaves(catalog);

interface AstNode {
  type: number;
  value?: string;
  options?: Record<string, { value: AstNode[] }>;
  children?: AstNode[];
}

/** Имена аргументов и тегов сообщения (0 — текст, 7 — «#» в plural). */
function collect(nodes: AstNode[], out: Set<string>): void {
  for (const n of nodes) {
    if (n.type !== 0 && n.type !== 7 && n.value) out.add(n.type === 8 ? `<${n.value}>` : n.value);
    if (n.options) for (const o of Object.values(n.options)) collect(o.value, out);
    if (n.children) collect(n.children, out);
  }
}

describe("каталог переводов", () => {
  it("у каждой строки три непустых перевода", () => {
    for (const [key, tri] of ALL) {
      expect(tri, key).toHaveLength(3);
      for (const s of tri) expect(s.trim().length, key).toBeGreaterThan(0);
    }
  });

  it("каждое сообщение — корректный ICU во всех языках, с одинаковыми аргументами", () => {
    for (const [key, tri] of ALL) {
      const sets = LOCALES.map((l, i) => {
        const names = new Set<string>();
        collect(new IntlMessageFormat(tri[i], l).getAst(), names);
        return [...names].sort().join(",");
      });
      expect(new Set(sets).size, `${key}: ${sets.join(" | ")}`).toBe(1);
    }
  });

  it("кыргызский и английский переведены, а не скопированы с русского", () => {
    const same = ALL.filter(([, [ru, ky, en]]) => /[А-Яа-яЁё]{4,}/.test(ru) && (ru === ky || ru === en)).map(([k]) => k);
    // Совпадать могут только термины, одинаковые в обоих языках (Миттельшпиль, Тактика…)
    const allowed = /(middlegame|tactics|editor|admin|zugzwang|castling|opening|endgame|xRayAttack|dashboard|mode|candidate|master|grandmaster|l7|l8|l9|l6|position|Rating|rating|errors\.FORBIDDEN|appName|progress\.record|puzzle_100\.title|win_level_10\.title|puzzleTitle|billing\.promo$|billing\.plan$|cls\.book|piece\.q$|piece\.r$)/i;
    expect(same.filter((k) => !allowed.test(k))).toEqual([]);
  });

  it("русские склонения через ICU plural", () => {
    const ru = createTranslator({ locale: "ru", messages: messagesFor("ru") });
    expect(ru("review.nextIn", { n: 1 })).toBe("Следующий повтор через 1 день");
    expect(ru("review.nextIn", { n: 3 })).toBe("Следующий повтор через 3 дня");
    expect(ru("review.nextIn", { n: 11 })).toBe("Следующий повтор через 11 дней");
    expect(ru("review.nextIn", { n: 22 })).toBe("Следующий повтор через 22 дня");
    const en = createTranslator({ locale: "en", messages: messagesFor("en") });
    expect(en("review.nextIn", { n: 1 })).toBe("Next review in 1 day");
    expect(en("review.nextIn", { n: 8 })).toBe("Next review in 8 days");
    const ky = createTranslator({ locale: "ky", messages: messagesFor("ky") });
    expect(ky("review.nextIn", { n: 8 })).toBe("Кийинки кайталоо 8 күндөн кийин");
  });

  it("select и подстановки", () => {
    const ky = createTranslator({ locale: "ky", messages: messagesFor("ky") });
    expect(ky("puzzles.sideToMove", { side: "w" })).toBe("Ак жүрөт");
    const en = createTranslator({ locale: "en", messages: messagesFor("en") });
    expect(en("dashboard.botLine", { level: 3, color: "b" })).toBe("Bot 3 · as Black");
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
