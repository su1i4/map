/** Строка на трёх языках: [русский, кыргызский, английский]. */
export type Tri = readonly [ru: string, ky: string, en: string];
export interface Catalog {
  readonly [key: string]: Tri | Catalog;
}

/** Из каталога с тройками — дерево сообщений одного языка. */
export type ToMessages<T> = {
  -readonly [K in keyof T]: T[K] extends Tri ? string : ToMessages<T[K]>;
};

export function pick<T extends Catalog>(catalog: T, index: 0 | 1 | 2): ToMessages<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(catalog)) {
    out[k] = Array.isArray(v) ? (v as Tri)[index] : pick(v as Catalog, index);
  }
  return out as ToMessages<T>;
}
