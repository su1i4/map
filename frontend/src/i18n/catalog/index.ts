import { auth } from "./auth";
import { common } from "./common";
import { errors } from "./errors";
import { meta } from "./meta";
import { nav } from "./nav";
import { landing } from "./landing";
import { dashboard } from "./dashboard";
import { game } from "./game";
import { play } from "./play";
import { puzzleThemes } from "./puzzle-themes";
import { puzzles } from "./puzzles";
import { progress } from "./progress";
import { history } from "./history";
import { favorites } from "./favorites";
import { billing } from "./billing";
import { learn } from "./learn";
import { review } from "./review";
import { onboarding } from "./onboarding";
import { analysis } from "./analysis";
import { editor } from "./editor";
import type { Catalog } from "./types";

/**
 * Все тексты интерфейса. Каждая строка — тройка [ru, ky, en]:
 * TypeScript не даст добавить строку без одного из переводов.
 */
export const catalog = {
  common,
  errors,
  meta,
  auth,
  nav,
  landing,
  dashboard,
  game,
  play,
  puzzleThemes,
  puzzles,
  progress,
  history,
  favorites,
  billing,
  learn,
  review,
  onboarding,
  analysis,
  editor,
} satisfies Catalog;
