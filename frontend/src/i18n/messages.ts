import { catalog } from "./catalog";
import { pick, type ToMessages } from "./catalog/types";
import type { Locale } from "./config";

export type Messages = ToMessages<typeof catalog>;

const INDEX: Record<Locale, 0 | 1 | 2> = { ru: 0, ky: 1, en: 2 };
const cache = new Map<Locale, Messages>();

export function messagesFor(locale: Locale): Messages {
  let m = cache.get(locale);
  if (!m) {
    m = pick(catalog, INDEX[locale]);
    cache.set(locale, m);
  }
  return m;
}
