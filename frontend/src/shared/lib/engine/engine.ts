import { parseBestMove, parseInfo, toWhitePov, type Score } from "../chess/uci";

/** Канал до движка: Web Worker в браузере, процесс/модуль в тестах. */
export interface EngineTransport {
  send(command: string): void;
  subscribe(onLine: (line: string) => void, onError: (error: Error) => void): void;
  terminate(): void;
}

export interface SearchParams {
  fen: string;
  depth?: number;
  movetimeMs?: number;
  multiPv?: number;
  /** 0..20, по умолчанию 20 (полная сила) */
  skillLevel?: number;
  /** Ограничение силы по Elo (1320..3190) или null — без ограничения */
  elo?: number | null;
}

export interface SearchLine {
  multipv: number;
  depth: number;
  /** С точки зрения белых */
  score: Score;
  pv: string[];
}

export interface SearchResult {
  bestMove: string | null;
  lines: SearchLine[];
  depth: number;
  /** Поиск прерван более новым запросом */
  cancelled: boolean;
}

export class EngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EngineError";
  }
}

const MIN_ELO = 1320;
const MAX_ELO = 3190;

/**
 * Обёртка над UCI-движком.
 * - Команды идут строго по очереди: следующий поиск стартует только после bestmove предыдущего.
 * - Новый поиск прерывает текущий (stop), а запросы, которые успели устареть, вообще не запускаются.
 */
export class UciEngine {
  private readonly listeners = new Set<(line: string) => void>();
  private readonly failListeners = new Set<(error: Error) => void>();
  private failure: Error | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private generation = 0;
  private searching = false;
  private readonly options = new Map<string, string>();
  private readonly initialized: Promise<void>;

  constructor(
    private readonly transport: EngineTransport,
    private readonly timeoutMs = 30_000,
  ) {
    transport.subscribe(
      (line) => {
        for (const listener of [...this.listeners]) listener(line);
      },
      (error) => this.fail(error),
    );
    this.initialized = this.init();
    // Не даём необработанному reject «всплыть», ошибку получат вызывающие.
    this.initialized.catch(() => undefined);
  }

  get isDead(): boolean {
    return this.failure !== null;
  }

  ready(): Promise<void> {
    return this.initialized;
  }

  /** Сброс хеша между партиями. */
  newGame(): Promise<void> {
    return this.enqueue(async () => {
      this.transport.send("ucinewgame");
      await this.sync();
    });
  }

  search(
    params: SearchParams,
    onUpdate?: (lines: SearchLine[]) => void,
  ): Promise<SearchResult> {
    const gen = ++this.generation;
    if (this.searching) this.transport.send("stop");
    return this.enqueue(() => this.runSearch(gen, params, onUpdate));
  }

  /** Прервать текущий поиск (результат придёт с cancelled: true). */
  stop(): void {
    this.generation++;
    if (this.searching) this.transport.send("stop");
  }

  destroy(): void {
    this.fail(new EngineError("Движок остановлен"));
    this.transport.terminate();
  }

  private async runSearch(
    gen: number,
    params: SearchParams,
    onUpdate?: (lines: SearchLine[]) => void,
  ): Promise<SearchResult> {
    const cancelled: SearchResult = { bestMove: null, lines: [], depth: 0, cancelled: true };
    await this.initialized;
    if (gen !== this.generation) return cancelled;

    const elo = params.elo ?? null;
    await this.applyOptions({
      MultiPV: String(Math.max(1, Math.min(params.multiPv ?? 1, 5))),
      "Skill Level": String(Math.max(0, Math.min(params.skillLevel ?? 20, 20))),
      UCI_LimitStrength: elo === null ? "false" : "true",
      ...(elo === null ? {} : { UCI_Elo: String(Math.max(MIN_ELO, Math.min(elo, MAX_ELO))) }),
    });
    if (gen !== this.generation) return cancelled;

    const sideToMove = params.fen.split(" ")[1] === "b" ? "b" : "w";
    const lines = new Map<number, SearchLine>();
    let depth = 0;

    const go =
      params.movetimeMs !== undefined
        ? `go movetime ${Math.max(10, Math.round(params.movetimeMs))}`
        : `go depth ${Math.max(1, Math.min(params.depth ?? 12, 40))}`;
    const limit = this.timeoutMs + (params.movetimeMs ?? 0);

    this.transport.send(`position fen ${params.fen}`);
    this.searching = true;
    try {
      const bestLine = await this.waitFor((line) => {
        const info = parseInfo(line);
        if (info && info.pv.length > 0) {
          const prev = lines.get(info.multipv);
          if (!prev || info.depth >= prev.depth) {
            lines.set(info.multipv, {
              multipv: info.multipv,
              depth: info.depth,
              score: toWhitePov(info.score, sideToMove),
              pv: info.pv,
            });
            depth = Math.max(depth, info.depth);
            if (onUpdate && gen === this.generation) onUpdate(sorted(lines));
          }
          return false;
        }
        return parseBestMove(line) !== undefined;
      }, limit, () => this.transport.send(go));
      return {
        bestMove: parseBestMove(bestLine) ?? null,
        lines: sorted(lines),
        depth,
        cancelled: gen !== this.generation,
      };
    } finally {
      this.searching = false;
    }
  }

  private async init(): Promise<void> {
    await this.waitFor((l) => l === "uciok", this.timeoutMs, () => this.transport.send("uci"));
    await this.sync();
  }

  private sync(): Promise<string> {
    return this.waitFor((l) => l === "readyok", this.timeoutMs, () =>
      this.transport.send("isready"),
    );
  }

  private async applyOptions(next: Record<string, string>): Promise<void> {
    let changed = false;
    for (const [name, value] of Object.entries(next)) {
      if (this.options.get(name) === value) continue;
      this.transport.send(`setoption name ${name} value ${value}`);
      this.options.set(name, value);
      changed = true;
    }
    if (changed) await this.sync();
  }

  /**
   * Ждёт строку, для которой predicate вернёт true.
   * `start` вызывается после подписки — чтобы не пропустить быстрый ответ.
   */
  private waitFor(
    predicate: (line: string) => boolean,
    timeoutMs: number,
    start?: () => void,
  ): Promise<string> {
    if (this.failure) return Promise.reject(this.failure);
    return new Promise<string>((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timer);
        this.listeners.delete(onLine);
        this.failListeners.delete(onFail);
      };
      const onLine = (line: string) => {
        if (!predicate(line)) return;
        cleanup();
        resolve(line);
      };
      const onFail = (error: Error) => {
        cleanup();
        reject(error);
      };
      const timer = setTimeout(() => {
        cleanup();
        const error = new EngineError("Движок не отвечает");
        this.fail(error);
        reject(error);
      }, timeoutMs);
      this.listeners.add(onLine);
      this.failListeners.add(onFail);
      try {
        start?.();
      } catch (e) {
        cleanup();
        reject(e instanceof Error ? e : new EngineError(String(e)));
      }
    });
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(() => {
      if (this.failure) throw this.failure;
      return task();
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  private fail(error: Error): void {
    if (this.failure) return;
    this.failure = error;
    for (const listener of [...this.failListeners]) listener(error);
  }
}

function sorted(lines: Map<number, SearchLine>): SearchLine[] {
  return [...lines.values()].sort((a, b) => a.multipv - b.multipv);
}
