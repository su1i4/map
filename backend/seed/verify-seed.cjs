// Проверяет стартовые задачи на Stockfish и пересобирает puzzles-seed.csv.
// Нужен установленный frontend (там лежит stockfish): node seed/verify-seed.cjs
// Проверка стартовых задач Stockfish'ем: решение = лучший ход, второй ход заметно хуже.
const { Chess } = require(require("path").join(__dirname, "../../frontend/node_modules/chess.js"));
const sfFactory = require(require("path").join(__dirname, "../../frontend/node_modules/stockfish"));

const CANDIDATES = [
  { id: "seed01", fen: "1r4k1/5ppp/8/8/8/8/5PPP/R5K1 b - - 0 1", setup: "b8b2", themes: ["backRankMate", "endgame"], rating: 1100, n: 2 },
  { id: "seed02", fen: "3q2rk/6pp/8/4N3/8/8/5PPP/6K1 b - - 0 1", setup: "d8d4", themes: ["smotheredMate", "middlegame"], rating: 1150, n: 1 },
  { id: "seed03", fen: "5rk1/5ppp/5n2/8/8/3Q4/2B2PPP/6K1 b - - 0 1", setup: "f6d5", themes: ["kingsideAttack", "middlegame"], rating: 950, n: 1 },
  { id: "seed04", fen: "r6k/3R4/5N2/8/8/8/5PPP/6K1 b - - 0 1", setup: "a8a2", themes: ["arabianMate", "endgame"], rating: 1050, n: 1 },
  { id: "seed05", fen: "r3kb2/pp3ppp/8/1N6/8/8/P4PPP/R5K1 b q - 0 1", setup: "f8c5", themes: ["fork", "middlegame"], rating: 1250, n: 2 },
  { id: "seed06", fen: "5rk1/5ppp/1q6/3N4/8/8/5PPP/R5K1 b - - 0 1", setup: "b6c6", themes: ["fork", "middlegame"], rating: 1300, n: 2 },
  { id: "seed07", fen: "r3k3/ppp2pp1/8/8/4B2q/8/PP3PPP/4R1K1 b q - 0 1", setup: "h4h7", themes: ["discoveredAttack", "middlegame"], rating: 1200, n: 1 },
  { id: "seed08", fen: "7q/pp4k1/8/8/8/8/P4P1P/2B3K1 b - - 0 1", setup: "g7f6", themes: ["skewer", "endgame"], rating: 1350, n: 2 },
  { id: "seed09", fen: "5rk1/2q3pp/4P3/8/1B6/5Q2/5PPP/3R2K1 b - - 0 1", setup: "c7c2", themes: ["backRankMate", "middlegame"], rating: 1250, n: 1 },
  { id: "seed10", pgn: "1. e4 e5 2. Nf3 Qh4", themes: ["hangingPiece", "opening"], rating: 600, n: 1 },
  { id: "seed11", pgn: "1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6", themes: ["attackingF2F7", "opening"], rating: 650, n: 1 },
  { id: "seed12", pgn: "1. f3 e5 2. g4", themes: ["opening"], rating: 600, n: 1 },
  { id: "seed13", pgn: "1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1", themes: ["sacrifice", "attackingF2F7", "opening"], rating: 1500, n: 2 },
  { id: "seed14", pgn: "1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1", themes: ["kingsideAttack", "opening"], rating: 1300, n: 1 },
  { id: "seed15", fen: "8/1P4k1/8/8/8/8/8/4K3 b - - 0 1", setup: "g7f7", themes: ["promotion", "advancedPawn", "endgame"], rating: 700, n: 1, noMate: true },
];

const DEPTH = 18;
let onLine = () => {};
const sf = sfFactory("lite-single", (l) => onLine(l));
const send = (c) => setTimeout(() => sf.processCommand(c), 0);
const waitFor = (pred) => new Promise((res) => { onLine = (l) => { if (pred(l)) res(l); }; });

async function init() { const p = waitFor((l) => l === "uciok"); send("uci"); await p; const r = waitFor((l) => l === "readyok"); send("setoption name MultiPV value 2"); send("isready"); await r; }

async function analyse(fen) {
  const lines = {};
  const done = new Promise((res) => {
    onLine = (l) => {
      const m = l.match(/ depth (\d+) .*multipv (\d) score (cp|mate) (-?\d+).* pv (.+)$/);
      if (m && !/bound/.test(l)) lines[m[2]] = { depth: +m[1], type: m[3], value: +m[4], pv: m[5].split(" ") };
      if (l.startsWith("bestmove")) res(l.split(" ")[1]);
    };
  });
  send("ucinewgame"); send(`position fen ${fen}`); send(`go depth ${DEPTH}`);
  const best = await done;
  return { best, l1: lines["1"], l2: lines["2"] };
}
// оценка «для решающего» в сантипешках (мат → большое число, ближе мат — больше)
const val = (l) => !l ? -99999 : l.type === "mate" ? (l.value > 0 ? 100000 - l.value : -100000 - l.value) : l.value;

(async () => {
  await init();
  const rows = [];
  for (const c of CANDIDATES) {
    let fen, setup;
    const chess = new Chess();
    if (c.pgn) {
      chess.loadPgn(c.pgn);
      const hist = chess.history({ verbose: true });
      const last = hist[hist.length - 1];
      fen = last.before; setup = last.from + last.to + (last.promotion ?? "");
    } else { chess.load(c.fen); fen = c.fen; setup = c.setup; chess.move({ from: setup.slice(0, 2), to: setup.slice(2, 4), promotion: setup[4] }); }
    const moves = [setup];
    const problems = [];
    let mateIn = null, finalEval = null;
    for (let k = 0; k < c.n; k++) {
      const a = await analyse(chess.fen());
      if (k === 0 && a.l1.type === "mate" && a.l1.value > 0 && !c.noMate) mateIn = a.l1.value;
      const isFinal = k === c.n - 1;
      const v1 = val(a.l1), v2 = val(a.l2);
      const gapOk = a.l1.type === "mate"
        ? (isFinal ? true : !(a.l2 && a.l2.type === "mate" && a.l2.value > 0 && a.l2.value <= a.l1.value))
        : v1 - v2 >= 200;
      if (!gapOk) problems.push(`ход ${k + 1}: неуникально (${a.best} ${v1} vs ${a.l2?.pv[0]} ${v2})`);
      const mv = a.best;
      chess.move({ from: mv.slice(0, 2), to: mv.slice(2, 4), promotion: mv[4] });
      moves.push(mv);
      if (chess.isCheckmate()) break;
      if (!isFinal) {
        const r = await analyse(chess.fen());
        chess.move({ from: r.best.slice(0, 2), to: r.best.slice(2, 4), promotion: r.best[4] });
        moves.push(r.best);
      } else {
        const after = await analyse(chess.fen()); // ходит соперник → разворачиваем знак
        finalEval = after.l1 ? -val(after.l1) : null;
      }
    }
    const solverMoves = moves.length / 2;
    if (mateIn !== null && !chess.isCheckmate()) problems.push(`мат в ${mateIn}, но решение длиной ${solverMoves} не доводит до мата`);
    if (mateIn === null && (finalEval === null || finalEval < 300)) problems.push(`после решения оценка всего ${finalEval}`);
    const themes = [...c.themes];
    if (mateIn !== null) themes.push("mate", `mateIn${mateIn}`);
    else themes.push(finalEval >= 600 ? "crushing" : "advantage");
    themes.push(solverMoves === 1 ? "oneMove" : solverMoves === 2 ? "short" : solverMoves === 3 ? "long" : "veryLong");
    const sans = (() => { const t = new Chess(fen); return moves.map((m) => t.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }).san).join(" "); })();
    console.log(`${problems.length ? "FAIL" : "OK  "} ${c.id} ${mateIn ? "мат в " + mateIn : "оценка " + finalEval}: ${sans}${problems.length ? "  ← " + problems.join("; ") : ""}`);
    if (!problems.length) rows.push([c.id, fen, moves.join(" "), c.rating, 75, 95, 0, [...new Set(themes)].sort().join(" "), "", ""].join(","));
  }
  require("fs").writeFileSync(require("path").join(__dirname, "puzzles-seed.csv"), "PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags\n" + rows.join("\n") + "\n");
  console.log(`\nпрошли ${rows.length}/${CANDIDATES.length}`);
  sf.terminate(); process.exit(0);
})();
