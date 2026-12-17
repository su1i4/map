import { auth } from "./auth";
import { common } from "./common";
import { errors } from "./errors";
import { meta } from "./meta";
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
} satisfies Catalog;
