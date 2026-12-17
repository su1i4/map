import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { catalog } from "@/i18n/catalog";

/** Темы задач Lichess: названия на трёх языках — в catalog.puzzleThemes. */
type ThemeKey = keyof typeof catalog.puzzleThemes.names;
export type ThemeGroupKey = keyof typeof catalog.puzzleThemes.groups;

export function isKnownTheme(key: string): key is ThemeKey {
  return Object.prototype.hasOwnProperty.call(catalog.puzzleThemes.names, key);
}

export const THEME_GROUPS: { key: ThemeGroupKey; themes: string[] }[] = [
  { key: "mates", themes: ["mateIn1", "mateIn2", "mateIn3", "mateIn4", "mateIn5", "backRankMate", "smotheredMate", "arabianMate", "anastasiaMate", "bodenMate", "doubleBishopMate", "dovetailMate", "hookMate", "killBoxMate", "vukovicMate"] },
  { key: "tactics", themes: ["fork", "pin", "skewer", "discoveredAttack", "doubleCheck", "deflection", "attraction", "capturingDefender", "interference", "clearance", "intermezzo", "xRayAttack", "trappedPiece", "hangingPiece", "quietMove", "defensiveMove", "zugzwang"] },
  { key: "attack", themes: ["sacrifice", "attackingF2F7", "kingsideAttack", "queensideAttack", "exposedKing"] },
  { key: "phase", themes: ["opening", "middlegame", "endgame"] },
  { key: "endgames", themes: ["pawnEndgame", "rookEndgame", "bishopEndgame", "knightEndgame", "queenEndgame", "queenRookEndgame"] },
  { key: "special", themes: ["promotion", "underPromotion", "advancedPawn", "enPassant", "castling"] },
  { key: "length", themes: ["oneMove", "short", "long", "veryLong"] },
  { key: "goal", themes: ["crushing", "advantage", "equality"] },
  { key: "masters", themes: ["master", "masterVsMaster", "superGM"] },
];

/** Название темы на текущем языке (неизвестная тема — как есть). */
export function useThemeName(): (key: string) => string {
  const t = useTranslations("puzzleThemes");
  return useCallback((key: string) => (isKnownTheme(key) ? t(`names.${key}`) : key), [t]);
}
