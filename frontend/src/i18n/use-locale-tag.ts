"use client";

import { useLocale } from "next-intl";
import { INTL_TAG } from "./config";

/** BCP-47 тег для toLocaleDateString/Intl: ru-RU, ky-KG, en-GB. */
export function useLocaleTag(): string {
  return INTL_TAG[useLocale()];
}
