import { createRequire } from "node:module";
import type { EngineTransport } from "../engine";

const require = createRequire(import.meta.url);

/** Stockfish (тот же lite-single, что в браузере), запущенный прямо в Node — для тестов. */
export function createNodeTransport(): EngineTransport {
  type Sf = { processCommand(cmd: string): void; terminate(): void };
  let onLineCb: (line: string) => void = () => undefined;
  const factory = require("stockfish") as (
    flavor: string,
    cb: (line: string) => void,
  ) => Sf;
  const sf = factory("lite-single", (line) => onLineCb(line));
  return {
    // Команды отправляем асинхронно: синхронный вызов из обработчика вывода ломает WASM-сборку.
    send: (cmd) => setTimeout(() => sf.processCommand(cmd), 0),
    subscribe: (onLine) => {
      onLineCb = onLine;
    },
    terminate: () => sf.terminate(),
  };
}
