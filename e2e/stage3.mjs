// Этап 3: задачи. Нужны запущенные бэк и фронт и загруженный стартовый набор (npm run puzzles:seed).
// Запуск: CHROME_PATH=... node stage3.mjs
import puppeteer from "puppeteer-core";
import { Chess } from "chess.js";
import { mkdirSync, readFileSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = new URL("./shots", import.meta.url).pathname;
const SEED = process.env.SEED_CSV ?? new URL("../backend/seed/puzzles-seed.csv", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

// id → ходы решения (стартовый набор)
const SOLUTIONS = new Map(
  readFileSync(SEED, "utf8").trim().split("\n").slice(1).map((l) => {
    const c = l.split(",");
    return [c[0], { fen: c[1], moves: c[2].split(" ") }];
  }),
);

const results = [];
const check = (name, cond, extra = "") => {
  results.push({ name, ok: !!cond });
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  — " + extra : ""}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-gpu"],
});
const ctx = await browser.createBrowserContext();
const errors = [];
async function newPage(width = 1280, height = 900) {
  const p = await ctx.newPage();
  await p.setViewport({ width, height });
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  p.on("pageerror", (e) => errors.push(String(e)));
  return p;
}
const page = await newPage();

// Перехватываем выданные задачи, чтобы знать решение
let current = null;
page.on("response", async (r) => {
  if (/\/api\/puzzles\/(next|daily\/start)$/.test(r.url()) && r.status() === 200) {
    try {
      current = await r.json();
    } catch {}
  }
});

const text = () => page.evaluate(() => document.body.innerText);
const waitText = (s, timeout = 15000) =>
  page.waitForFunction((t) => document.body.innerText.includes(t), { timeout }, s).then(() => true, () => false);
const clickSquare = async (square) => {
  const box = await (await page.$(`#puzzle-board-square-${square}`)).boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
};
const clickByText = (label) =>
  page.evaluate((l) => {
    const el = [...document.querySelectorAll("button, a")].find((b) => b.innerText.trim().includes(l));
    if (!el) throw new Error(`Нет кнопки «${l}»`);
    el.click();
  }, label);
const waitSolving = () =>
  page.waitForSelector('[data-testid="puzzle-status"][data-phase="solving"]', { timeout: 15000 });
/** Ждём новую задачу: ответ сервера получен и подводящий ход соперника сыгран */
async function waitPuzzle() {
  for (let i = 0; i < 150 && !current; i++) await sleep(100);
  await waitSolving();
  const got = current;
  current = null;
  return got;
}
async function playUci(uci) {
  await clickSquare(uci.slice(0, 2));
  await clickSquare(uci.slice(2, 4));
  if (uci.length === 5) {
    await page.waitForSelector('[aria-label="Ферзь"]', { timeout: 3000 });
    await page.click('[aria-label="Ферзь"]');
  }
}
/** Решить текущую задачу правильно */
async function solveCurrent(puzzle) {
  const sol = SOLUTIONS.get(puzzle.puzzle.id).moves;
  for (let i = 1; i < sol.length; i += 2) {
    await waitSolving();
    await playUci(sol[i]);
    await sleep(150);
  }
  return waitText("Решено!");
}

await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await page.evaluate(async (email) => {
  await fetch("/api/auth/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "Shahmat2026", displayName: "Решатель" }),
  });
}, `stage3_${Date.now()}@chess.kg`);

// ───────── Хаб ─────────
await page.goto(`${BASE}/puzzles`, { waitUntil: "networkidle0" });
check("Хаб задач открылся", await waitText("Решать задачи"));
check("Стартовый рейтинг 1500?", (await page.$eval('[data-testid="puzzle-rating"]', (e) => e.innerText)).replace(/\s/g, "") === "1500?");
check("Задача дня на хабе", !!(await page.$('[data-testid="daily-card"]')));
check("Группа «Маты» с темами", (await text()).includes("Мат в 1 ход"));
await page.screenshot({ path: `${OUT}/s3-01-hub.png`, fullPage: true });

// ───────── Рейтинговая задача: решаем ─────────
await page.click('[data-testid="start-rated"]');
const p1 = await waitPuzzle();
check("Задача выдана", !!p1 && SOLUTIONS.has(p1.puzzle.id), p1?.puzzle.id);
const solverWhite = p1.puzzle.fen.split(" ")[1] === "b";
const a1 = await (await page.$("#puzzle-board-square-a1")).boundingBox();
const a8 = await (await page.$("#puzzle-board-square-a8")).boundingBox();
check("Доска повёрнута к решающему", solverWhite ? a1.y > a8.y : a1.y < a8.y);
check("Рейтинг задачи скрыт до решения", (await text()).includes("Рейтинг задачи\n?"));
await page.screenshot({ path: `${OUT}/s3-02-solving.png` });
check("Правильное решение → «Решено!»", await solveCurrent(p1));
const delta1 = await page.$eval('[data-testid="rating-change"]', (e) => e.innerText).catch(() => "");
check("Рейтинг вырос", /\+\d+/.test(delta1), delta1);
check("После решения видны темы", !!(await page.$('[data-testid="puzzle-themes"]')));
await page.screenshot({ path: `${OUT}/s3-03-solved.png` });

// ───────── Ошибка и показ решения ─────────
await page.click('[data-testid="next-puzzle"]');
const p2 = await waitPuzzle();
const sol2 = SOLUTIONS.get(p2.puzzle.id).moves;
const chess = new Chess(p2.puzzle.fen);
chess.move({ from: sol2[0].slice(0, 2), to: sol2[0].slice(2, 4) });
const wrong = chess
  .moves({ verbose: true })
  .filter((m) => !m.promotion)
  .map((m) => m.from + m.to)
  .find((u) => {
    if (u === sol2[1]) return false;
    const c = new Chess(chess.fen());
    c.move({ from: u.slice(0, 2), to: u.slice(2, 4) });
    return !c.isCheckmate();
  });
await playUci(wrong);
check("Неверный ход → «Не то»", await waitText("Не то"));
const delta2 = await page.$eval('[data-testid="rating-change"]', (e) => e.innerText).catch(() => "");
check("Рейтинг упал", /−\d+/.test(delta2), delta2);
const redSquares = await page.$$eval('[data-square] > div[style*="220, 38, 38"]', (l) => l.length);
check("Ошибочный ход подсвечен красным", redSquares === 2, String(redSquares));
await page.screenshot({ path: `${OUT}/s3-04-wrong.png` });
await clickByText("Показать решение");
await sleep(700 * (sol2.length - 1) + 800);
const lastSol = sol2[sol2.length - 1];
const pieceOnTarget = await page.$eval(`#puzzle-board-square-${lastSol.slice(2, 4)}`, (e) => e.querySelector("svg") !== null);
check("Решение проиграно на доске", pieceOnTarget);

// ───────── Подсказка ─────────
await page.click('[data-testid="next-puzzle"]');
const p3 = await waitPuzzle();
const sol3 = SOLUTIONS.get(p3.puzzle.id).moves;
await clickByText("Подсказка");
await sleep(500);
const gold = await page.$$eval('[data-square] > div[style*="199, 154, 58, 0.75"]', (l) => l.map((d) => d.parentElement.dataset.square));
check("Подсказка подсвечивает фигуру", gold.length === 1 && gold[0] === sol3[1].slice(0, 2), gold.join(","));
check("Задача стала нерейтинговой", (await text()).includes("Без рейтинга"));
check("После подсказки решаем → рейтинг не меняется", (await solveCurrent(p3)) && (await text()).includes("Рейтинг не изменился"));

// ───────── Сдаться ─────────
await page.click('[data-testid="next-puzzle"]');
await waitPuzzle();
await clickByText("Сдаться");
check("Сдаться → провал", await waitText("Не то"));

// ───────── По теме ─────────
await page.goto(`${BASE}/puzzles`, { waitUntil: "networkidle0" });
await page.evaluate(() => {
  [...document.querySelectorAll("a")].find((a) => a.innerText.includes("Мат в 1 ход")).click();
});
await page.waitForFunction(() => location.search.includes("themes=mateIn1"), { timeout: 10000 });
const p5 = await waitPuzzle();
check("Тематическая задача с нужной темой", p5.puzzle.themes.includes("mateIn1"), p5.puzzle.themes.join(" "));
await solveCurrent(p5);
check("Темы после решения на русском", (await page.$eval('[data-testid="puzzle-themes"]', (e) => e.innerText)).includes("Мат в 1 ход"));

// ───────── Задача дня ─────────
await page.goto(`${BASE}/puzzles/train?mode=daily`, { waitUntil: "networkidle0" });
const pd = await waitPuzzle();
check("Задача дня решена", await solveCurrent(pd));
await page.goto(`${BASE}/puzzles`, { waitUntil: "networkidle0" });
await page.waitForSelector('[data-testid="daily-card"]');
check("Задача дня отмечена решённой", (await page.$eval('[data-testid="daily-card"]', (e) => e.innerText)).includes("Решена"));
const recent = await page.$$eval('[data-testid="recent-puzzles"] li', (l) => l.length).catch(() => 0);
check("История последних задач", recent >= 5, String(recent));
check("Рейтинг на хабе изменился", (await page.$eval('[data-testid="puzzle-rating"]', (e) => e.innerText)) !== "1500?");
await page.screenshot({ path: `${OUT}/s3-05-hub-after.png`, fullPage: true });

// ───────── Мобильная версия ─────────
const m = await newPage(390, 844);
for (const path of ["/puzzles", "/puzzles/train"]) {
  await m.goto(`${BASE}${path}`, { waitUntil: "networkidle0" });
  await sleep(1500);
  check(`Мобильный ${path} без горизонтального скролла`, !(await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)));
  await m.screenshot({ path: `${OUT}/s3-mobile${path.replaceAll("/", "-")}.png`, fullPage: true });
}

const unexpected = errors.filter((e) => !/status of (401|404|409)/.test(e));
check("Нет ошибок в консоли", unexpected.length === 0, unexpected.slice(0, 3).join(" | "));
await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
