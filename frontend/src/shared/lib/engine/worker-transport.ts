import type { EngineTransport } from "./engine";
import { EngineError } from "./engine";

export const ENGINE_URL = "/engine/stockfish.js";

/** Stockfish в Web Worker — вычисления не блокируют интерфейс. */
export function createWorkerTransport(url = ENGINE_URL): EngineTransport {
  const worker = new Worker(url);
  return {
    send: (command) => worker.postMessage(command),
    subscribe: (onLine, onError) => {
      worker.onmessage = (event: MessageEvent<unknown>) => {
        // Кроме строк UCI движок может слать объекты прогресса загрузки — их пропускаем.
        if (typeof event.data === "string") {
          for (const line of event.data.split("\n")) {
            if (line) onLine(line);
          }
        }
      };
      worker.onerror = (event) => {
        event.preventDefault();
        onError(new EngineError(event.message || "Не удалось загрузить движок"));
      };
    },
    terminate: () => worker.terminate(),
  };
}
