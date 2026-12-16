// Копирует Stockfish (lite, single-thread) в public/engine — его грузит Web Worker.
// Имена важны: движок ищет .wasm рядом с собой по имени скрипта (stockfish.js → stockfish.wasm).
// Запускается автоматически после npm install (postinstall).
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pkgDir = dirname(require.resolve("stockfish/package.json"));
const outDir = join(process.cwd(), "public", "engine");
mkdirSync(outDir, { recursive: true });

const files = [
  ["bin/stockfish-19-lite-single.js", "stockfish.js"],
  ["bin/stockfish-19-lite-single.wasm", "stockfish.wasm"],
  ["Copying.txt", "COPYING.txt"],
];
for (const [from, to] of files) {
  const src = join(pkgDir, from);
  if (!existsSync(src)) throw new Error(`Не найден ${src}`);
  copyFileSync(src, join(outDir, to));
}
console.log("Stockfish скопирован в public/engine");
