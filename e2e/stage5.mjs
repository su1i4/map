// Этап 5: онбординг и тест уровня, повтор ошибок, избранное, история, прогресс, достижения.
// Нужны бэк, фронт, задачи (puzzles:seed) и уроки (lessons:seed). Запуск: node stage5.mjs
import puppeteer from "puppeteer-core";
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = new URL("./shots", import.meta.url).pathname;
const SEED = process.env.SEED_CSV ?? new URL("../backend/seed/puzzles-seed.csv", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const SOLUTIONS = new Map(
  readFileSync(SEED, "utf8")
    .trim()
    .split("\n")
    .slice(1)
    .map((l) => {
      const [id, , moves] = l.split(",");
      return [id, moves.split(" ")];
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
const errors = [];
const ctx = await browser.createBrowserContext();
const page = await ctx.newPage();
await page.setViewport({ width: 1280, height: 900 });
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e)));

// Перехватываем выданные задачи, чтобы знать решение
let current = null;
page.on("response", async (r) => {
  const u = r.url();
  if (r.status() !== 200 || r.request().method() !== "POST") return;
  try {
    if (/\/api\/puzzles\/(next|daily\/start|review\/[^/]+\/start)$/.test(u)) current = await r.json();
    if (/\/api\/onboarding\/placement\/(start|next)$/.test(u)) {
      const body = await r.json();
      if (!body.done) current = body.started;
    }
  } catch {}
});

const text = () => page.evaluate(() => document.body.innerText);
const waitText = (s, timeout = 15000) =>
  page.waitForFunction((t) => document.body.innerText.includes(t), { timeout }, s).then(
    () => true,
    () => false,
  );
const clickSquare = async (board, square) => {
  const el = await page.$(`#${board}-square-${square}`);
  await el.scrollIntoView();
  const box = await el.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
};
const clickByText = (label, selector = "button, a") =>
  page.evaluate(
    (l, sel) => {
      const el = [...document.querySelectorAll(sel)].find((b) => b.innerText.trim().includes(l));
      if (!el) throw new Error(`Нет элемента «${l}»`);
      el.click();
    },
    label,
    selector,
  );
const waitSolving = () => page.waitForSelector('[data-testid="puzzle-status"][data-phase="solving"]', { timeout: 15000 });
async function waitPuzzle() {
  for (let i = 0; i < 150 && !current; i++) await sleep(100);
  await waitSolving();
  const got = current;
  current = null;
  return got;
}
async function solveCurrent(p) {
  const sol = SOLUTIONS.get(p.puzzle.id);
  for (let i = 1; i < sol.length; i += 2) {
    await waitSolving();
    await clickSquare("puzzle-board", sol[i].slice(0, 2));
    await clickSquare("puzzle-board", sol[i].slice(2, 4));
    await sleep(150);
  }
  return page
    .waitForSelector('[data-testid="puzzle-status"][data-phase="solved"]', { timeout: 10000 })
    .then(() => true, () => false);
}
const api = (path, method = "GET", body) =>
  page.evaluate(
    async (path, method, body) => {
      // access-токен живёт в памяти приложения — берём свежий через refresh-cookie
      const rt = await fetch("/api/auth/refresh", { method: "POST" });
      const { accessToken } = await rt.json();
      const res = await fetch(`/api${path}`, {
        method,
        headers: { "content-type": "application/json", authorization: `Bearer ${accessToken}` },
        body: body ? JSON.stringify(body) : undefined,
      });
      return { status: res.status, body: res.status === 204 ? null : await res.json() };
    },
    path,
    method,
    body,
  );
// Строка подключения к рабочей базе: PG_URL (по умолчанию локальный Postgres из README)
const PG_URL = process.env.PG_URL ?? "postgres://postgres:postgres@localhost:5432/chess";
const psql = (sql) =>
  execSync(`psql "${PG_URL}" -tAc "${sql.replace(/"/g, '\\"')}"`).toString().trim();

// ───────── Регистрация → онбординг ─────────
const email = `stage5_${Date.now()}@chess.kg`;
await page.goto(`${BASE}/register`, { waitUntil: "networkidle0" });
await page.type('input[name="displayName"]', "Ученик пятого этапа");
await page.type('input[name="email"]', email);
await page.type('input[name="password"]', "Shahmat2026");
await page.type('input[name="confirmPassword"]', "Shahmat2026");
await page.click('button[type="submit"]');
await page.waitForSelector('[data-testid="onboarding"]', { timeout: 15000 }).catch(() => null);
check("После регистрации — онбординг", page.url().includes("/onboarding"), page.url());
check("Три пути на выбор", !!(await page.$('[data-testid="path-beginner"]')) && !!(await page.$('[data-testid="path-test"]')));
await page.screenshot({ path: `${OUT}/s5-01-onboarding.png` });

// ───────── Тест уровня ─────────
await page.click('[data-testid="path-test"]');
let p = await waitPuzzle();
check("Тест: первая задача", (await page.$eval('[data-testid="placement-step"]', (e) => e.innerText)) === "Задача 1 из 8");
check("В тесте нет подсказки", !(await page.$$eval("button", (l) => l.some((b) => b.innerText.includes("Подсказка")))));
check("Первая задача теста решена на доске", await solveCurrent(p));
await page.screenshot({ path: `${OUT}/s5-02-placement.png` });
const toast1 = await page
  .waitForSelector('[data-testid="achievement-toast"]', { timeout: 6000 })
  .then(() => true, () => false);
check("Уведомление о достижении «Первая задача»", toast1 && (await text()).includes("Первая задача"));
for (let i = 2; i <= 8; i++) {
  await page.click('[data-testid="next-puzzle"]');
  p = await waitPuzzle();
  const label = await page.$eval('[data-testid="placement-step"]', (e) => e.innerText);
  if (label !== `Задача ${i} из 8`) check(`Шаг теста ${i}`, false, label);
  if (i % 2 === 0) await solveCurrent(p);
  else {
    await page.click('[data-testid="dont-know"]');
    await page.waitForSelector('[data-testid="puzzle-status"][data-phase="failed"]', { timeout: 10000 });
  }
}
check("Последняя задача: кнопка результата", (await text()).includes("Узнать результат"));
await page.click('[data-testid="next-puzzle"]');
const gotResult = await page
  .waitForSelector('[data-testid="placement-result"]', { timeout: 15000 })
  .then(() => true, () => false);
check("Итог теста показан", gotResult);
const estimate = Number(await page.$eval('[data-testid="placement-estimate"]', (e) => e.innerText));
// Чётные задачи решаем, нечётные (3, 5, 7) — «не знаю»: 1200+400+300−250+200−150+120−100+80 = 1800
check("Оценка по лесенке = 1800", estimate === 1800, String(estimate));
check("Уровень «Средний уровень»", (await text()).includes("Средний уровень"));
await page.screenshot({ path: `${OUT}/s5-03-placement-result.png` });

// ───────── Обучение: уровни ниже открыты ─────────
await page.goto(`${BASE}/learn`, { waitUntil: "networkidle0" });
const statuses = await page.$$eval("li[data-slug]", (l) => l.map((e) => e.dataset.status));
check("Все стартовые уроки открыты после теста", statuses.length > 10 && statuses.every((s) => s === "available"), statuses.slice(0, 4).join(","));

// ───────── Ошибка в уроке → повтор ─────────
const firstSlug = await page.$eval("li[data-slug]", (e) => e.dataset.slug);
await page.goto(`${BASE}/learn/${firstSlug}`, { waitUntil: "networkidle0" });
await page.waitForSelector('[data-testid="lesson-step"]');
check("Звёздочка избранного в уроке", !!(await page.$('[data-testid="favorite-lesson"]')));
await page.click('[data-testid="favorite-lesson"]');
await page.waitForFunction(() => document.querySelector('[data-testid="favorite-lesson"]')?.dataset.favorite === "1", { timeout: 5000 });
// Проходим урок, отвечая на вопрос неверно
let guard = 0;
while (guard++ < 15) {
  const type = await page.$eval('[data-testid="lesson-step"]', (e) => e.dataset.stepType);
  if (type === "choice") {
    await page.evaluate(() => {
      const opts = [...document.querySelectorAll('[data-testid="choice-option"]')];
      opts[opts.length - 1].click();
    });
    await sleep(200);
  } else if (type === "clickSquares") {
    await clickSquare("lesson-board", "a1");
    await page.click('[data-testid="check-squares"]');
  } else if (type !== "theory" && type !== "demo") {
    break;
  }
  const finish = await page.$('[data-testid="finish-lesson"]');
  if (finish) {
    await finish.click();
    break;
  }
  await page.click('[data-testid="next-step"]');
  await sleep(250);
}
const lessonResult = await page.waitForSelector('[data-testid="lesson-result"]', { timeout: 10000 }).then(() => true, () => false);
check("Урок завершён", lessonResult);
check("Подсказка про повтор ошибок", !!(await page.$('[data-testid="mistakes-to-review"]')));

// ───────── Задача: ошибка и избранное ─────────
await page.goto(`${BASE}/puzzles/train`, { waitUntil: "networkidle0" });
const failedPuzzle = await waitPuzzle();
check("Звёздочка у задачи", !!(await page.$('[data-testid="favorite-puzzle"]')));
await page.click('[data-testid="favorite-puzzle"]');
await page.waitForFunction(() => document.querySelector('[data-testid="favorite-puzzle"]')?.dataset.favorite === "1", { timeout: 5000 });
await clickByText("Сдаться");
await page.waitForSelector('[data-testid="puzzle-status"][data-phase="failed"]', { timeout: 10000 });

// ───────── Зевок из партии (разбор через API, как его сохраняет анализ) ─────────
const g = await api("/games", "POST", { engineLevel: 2, userColor: "w" });
await api(`/games/${g.body.id}/moves`, "PUT", { moves: ["f2f3", "e7e5", "g2g4", "d8h4"] });
const saved = await api(`/games/${g.body.id}/review`, "PUT", {
  depth: 10,
  accuracyWhite: 20,
  accuracyBlack: 100,
  classes: ["inaccuracy", "best", "blunder", "best"],
  evals: [-40, -30, -10000, -10000],
  bestMoves: ["e2e4", "d8h4", "d2d4", null],
});
check("Разбор партии сохранён с лучшими ходами", saved.status === 200);

// ───────── Дашборд ─────────
await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle0" });
await page.waitForSelector('[data-testid="today-panel"]', { timeout: 10000 });
check("Баннера онбординга нет (уже пройден)", !(await page.$('[data-testid="onboarding-banner"]')));
check("Серия 1 на дашборде", (await page.$eval('[data-testid="today-streak"]', (e) => e.innerText)).includes("1"));
const due = Number(await page.$eval('[data-testid="today-due"]', (e) => e.innerText));
check("К повторению: задача + шаги урока + зевок", due >= 3, String(due));
await page.screenshot({ path: `${OUT}/s5-04-dashboard.png`, fullPage: true });

// ───────── Повтор ошибок ─────────
await page.goto(`${BASE}/review`, { waitUntil: "networkidle0" });
await page.waitForSelector('[data-testid="review-session"]', { timeout: 15000 });
const total = Number((await page.$eval('[data-testid="review-counter"]', (e) => e.innerText)).split("/")[1]);
check("Очередь повторения загружена", total === due, `${total} vs ${due}`);
const seenKinds = new Set();
for (let i = 0; i < total; i++) {
  await sleep(300);
  await page.waitForSelector('#puzzle-board-square-a1, #review-board-square-a1, [data-testid="lesson-step"]', { timeout: 15000 });
  if (await page.$("#puzzle-board-square-a1")) {
    seenKinds.add("puzzle");
    const rp = await waitPuzzle();
    check("Повтор: та же проваленная задача", rp.puzzle.id === failedPuzzle.puzzle.id && rp.rated === false);
    check("Повтор задачи решён", await solveCurrent(rp));
    if (i === 0) await page.screenshot({ path: `${OUT}/s5-05-review-puzzle.png` });
    await page.click('[data-testid="next-puzzle"]');
    continue;
  }
  if (await page.$("#review-board-square-a1")) {
    seenKinds.add("game_move");
    check("Повтор: позиция перед зевком g4", (await text()).includes("g4"));
    await clickSquare("review-board", "d2");
    await clickSquare("review-board", "d4");
    await page.waitForSelector('[data-testid="review-result"]', { timeout: 30000 });
    const ok = await page.$eval('[data-testid="review-result"]', (e) => e.dataset.correct);
    check("Лучший ход d4 засчитан", ok === "1");
    await page.screenshot({ path: `${OUT}/s5-06-review-game.png` });
    await page.click('[data-testid="review-next"]');
    continue;
  }
  const type = await page.$eval('[data-testid="lesson-step"]', (e) => e.dataset.stepType).catch(() => null);
  if (type) {
    seenKinds.add("lesson_step");
    if (type === "choice") {
      await page.evaluate(() => document.querySelector('[data-testid="choice-option"]').click());
    } else if (type === "clickSquares") {
      await clickSquare("lesson-board", "a1");
      await page.click('[data-testid="check-squares"]');
    }
    const got = await page.waitForSelector('[data-testid="review-result"]', { timeout: 10000 }).then(() => true, () => false);
    if (!got) check(`Шаг урока (${type}) проверен сервером`, false);
    if (!seenKinds.has("shot-step")) {
      seenKinds.add("shot-step");
      await page.screenshot({ path: `${OUT}/s5-07-review-step.png` });
    }
    await page.click('[data-testid="review-next"]');
    continue;
  }
  check(`Неизвестная карточка №${i + 1}`, false);
  break;
}
check("В очереди были все три вида", ["puzzle", "game_move", "lesson_step"].every((k) => seenKinds.has(k)), [...seenKinds].join(","));
check("Экран завершения повторения", await page.waitForSelector('[data-testid="review-end"]', { timeout: 10000 }).then(() => true, () => false));

// ───────── Прогресс ─────────
await page.goto(`${BASE}/progress`, { waitUntil: "networkidle0" });
await page.waitForSelector('[data-testid="progress-page"]', { timeout: 15000 });
check("Календарь активности", !!(await page.$('[data-testid="activity-heatmap"]')));
const todayCount = await page.$$eval('[data-testid="activity-heatmap"] [data-count]', (l) => Math.max(...l.map((e) => Number(e.dataset.count))));
check("Сегодня в календаре есть активность", todayCount > 10, String(todayCount));
check("Карта навыков", !!(await page.$('[data-testid="skill-radar"]')));
check("Точность по стадиям партии", !!(await page.$('[data-testid="phases"]')));
const unlocked = await page.$$eval('[data-testid="achievements"] [data-unlocked="1"]', (l) => l.map((e) => e.dataset.code));
check("Открыты достижения: задача и партия", ["puzzle_1", "game_1"].every((c) => unlocked.includes(c)), unlocked.join(","));
await page.screenshot({ path: `${OUT}/s5-08-progress.png`, fullPage: true });

// ───────── История ─────────
await page.goto(`${BASE}/history`, { waitUntil: "networkidle0" });
await page.waitForSelector('[data-testid="puzzle-history"]', { timeout: 10000 });
const allCount = Number((await page.$eval('[data-testid="history-total"]', (e) => e.innerText)).replace(/\D/g, ""));
check("История задач: тест + тренировка + повтор", allCount === 10, String(allCount));
await page.select('[data-testid="filter-status"]', "failed");
await page.waitForFunction(() => document.querySelector('[data-testid="history-total"]')?.innerText.includes("4"), { timeout: 8000 }).catch(() => null);
check("Фильтр «Нерешённые»: 3 из теста + 1 сдана", (await page.$eval('[data-testid="history-total"]', (e) => e.innerText)).includes("4"));
await page.select('[data-testid="filter-mode"]', "placement");
await page.waitForFunction(() => document.querySelector('[data-testid="history-total"]')?.innerText.includes("3"), { timeout: 8000 }).catch(() => null);
check("Фильтр по режиму в адресе", page.url().includes("mode=placement") && page.url().includes("status=failed"));
await page.screenshot({ path: `${OUT}/s5-09-history.png`, fullPage: true });
await page.click('[data-testid="tab-games"]');
await page.waitForSelector('[data-testid="game-history"]', { timeout: 10000 });
check("История партий", (await text()).includes("Поражение"));
await page.select('[data-testid="filter-outcome"]', "win");
await waitText("Партий нет");
check("Фильтр «Победы» — пусто", (await text()).includes("Партий нет"));
await page.click('[data-testid="tab-lessons"]');
await page.waitForSelector('[data-testid="lesson-history"]', { timeout: 10000 });
check("История уроков", (await page.$$('[data-testid="lesson-history"] li')).length === 1);

// ───────── Избранное ─────────
await page.goto(`${BASE}/favorites`, { waitUntil: "networkidle0" });
await page.waitForSelector('[data-testid="favorites"]', { timeout: 10000 });
const kinds = await page.$$eval('[data-testid="favorites"] li[data-kind]', (l) => l.map((e) => e.dataset.kind).sort());
check("В избранном урок и задача", kinds.join(",") === "lesson,puzzle", kinds.join(","));
await page.type('[data-testid="new-collection"]', "Маты для повторения");
await page.keyboard.press("Enter");
await page.waitForSelector('[data-testid="collection-item"]', { timeout: 5000 });
await page.evaluate(() => document.querySelector('li[data-kind="puzzle"] [data-testid="collections-toggle"]').click());
await page.waitForSelector('li[data-kind="puzzle"] input[type="checkbox"]');
await page.click('li[data-kind="puzzle"] input[type="checkbox"]');
await page.waitForFunction(() => document.querySelector('[data-testid="collection-item"]')?.innerText.includes("1"), { timeout: 5000 });
await page.click('[data-testid="collection-item"]');
await page.waitForFunction(() => document.querySelectorAll('[data-testid="favorites"] li[data-kind]').length === 1, { timeout: 5000 }).catch(() => null);
const inColl = await page.$$eval('[data-testid="favorites"] li[data-kind]', (l) => l.map((e) => e.dataset.kind));
check("Фильтр по коллекции", inColl.join(",") === "puzzle", inColl.join(","));
await page.screenshot({ path: `${OUT}/s5-10-favorites.png`, fullPage: true });
await page.click('[data-testid="favorite-remove"]');
await page.waitForSelector('[data-testid="favorites-empty"]', { timeout: 5000 });
check("Убрано из избранного", true);

// ───────── Анализ партии: звёздочка ─────────
await page.goto(`${BASE}/analysis?game=${g.body.id}`, { waitUntil: "networkidle0" });
check("Звёздочка у партии в анализе", await page.waitForSelector('[data-testid="favorite-game"]', { timeout: 10000 }).then(() => true, () => false));

// ───────── Телефон ─────────
await page.setViewport({ width: 390, height: 844 });
await page.goto(`${BASE}/progress`, { waitUntil: "networkidle0" });
await page.waitForSelector('[data-testid="progress-page"]');
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
check("Прогресс на телефоне без горизонтальной прокрутки", !overflow);
await page.screenshot({ path: `${OUT}/s5-11-progress-mobile.png`, fullPage: true });

// Данные пользователя в базе
const uid = psql(`SELECT id FROM users WHERE email = '${email}'`);
check("В базе: уровень онбординга 4", psql(`SELECT placement_level FROM user_stats WHERE user_id = '${uid}'`) === "4");

const unexpected = errors.filter((e) => !/status of (401|403|404|409)/.test(e));
check("Нет ошибок в консоли", unexpected.length === 0, unexpected.slice(0, 3).join(" | "));
await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
