// Этап 2: игра с движком, анализ, разбор партии, редактор позиций.
// Нужны запущенные бэк и фронт. Запуск: CHROME_PATH=... node stage2.mjs
import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = new URL("./shots", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const results = [];
const check = (name, cond, extra = "") => {
  results.push({ name, ok: !!cond });
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  — " + extra : ""}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-gpu", "--autoplay-policy=no-user-gesture-required"],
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
const text = (p) => p.evaluate(() => document.body.innerText);
const waitText = (p, s, timeout = 20000) =>
  p
    .waitForFunction((t) => document.body.innerText.includes(t), { timeout }, s)
    .then(() => true)
    .catch(() => false);
// Кликаем мышью в центр поля, как человек (фигура поверх поля — это нормально)
const clickSquare = async (p, board, square) => {
  const box = await (await p.$(`#${board}-square-${square}`)).boundingBox();
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
};
const moveCount = (p) =>
  p.evaluate(() => document.querySelectorAll('[data-testid="move-list"] button').length);
const clickByText = (p, label) =>
  p.evaluate((l) => {
    const el = [...document.querySelectorAll("button, a")].find((b) => b.innerText.trim().includes(l));
    if (!el) throw new Error(`Нет кнопки «${l}»`);
    el.click();
  }, label);

const page = await newPage();
await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
const email = `stage2_${Date.now()}@chess.kg`;
await page.evaluate(async (email) => {
  await fetch("/api/auth/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "Shahmat2026", displayName: "Тестер" }),
  });
}, email);

// ───────── Игра с движком ─────────
await page.goto(`${BASE}/play`, { waitUntil: "networkidle0" });
check("Экран настройки партии", await waitText(page, "Начать партию"));
await clickByText(page, "Белыми");
await page.evaluate(() => {
  [...document.querySelectorAll("fieldset button")].find((b) => b.innerText.trim() === "10").click();
});
check("Описание уровня 10", (await text(page)).includes("Максимум"));
await clickByText(page, "Начать партию");
check("Партия началась", await waitText(page, "Ваш ход"));
await page.screenshot({ path: `${OUT}/s2-01-play-start.png` });

await clickSquare(page, "play-board", "e2");
await sleep(150);
const dots = await page.evaluate(
  () => document.querySelectorAll('[data-square] > div[style*="radial-gradient"]').length,
);
check("Клик по пешке показывает 2 возможных хода", dots === 2, `точек: ${dots}`);
await clickSquare(page, "play-board", "e4");
await page.waitForFunction(() => document.querySelectorAll('[data-testid="move-list"] button').length >= 2, { timeout: 20000 }).catch(() => {});
check("Бот ответил ходом", (await moveCount(page)) === 2);
check("Снова ход игрока", await waitText(page, "Ваш ход"));

// нелегальный ход не проходит
await clickSquare(page, "play-board", "e4");
await clickSquare(page, "play-board", "e6");
await sleep(400);
check("Нелегальный ход отклонён", (await moveCount(page)) === 2);

await clickByText(page, "Подсказка");
const arrowSel = '[data-testid="chess-board"] svg[viewBox="0 0 2048 2048"] path';
await page.waitForSelector(arrowSel, { timeout: 15000 }).catch(() => {});
const arrows = await page.$$eval(arrowSel, (l) => l.length);
check("Подсказка рисует стрелку", arrows === 1, `стрелок: ${arrows}`);

await clickByText(page, "Отменить");
await sleep(400);
check("Отмена убирает свой ход и ответ бота", (await moveCount(page)) === 0);

// Сдача
await clickByText(page, "Сдаться");
await clickByText(page, "Точно сдаться?");
check("Сдача → поражение", await waitText(page, "Поражение"));
await clickByText(page, "Новая партия");
check("Новая партия → снова настройка", await waitText(page, "Начать партию"));

// Партия с позиции: мат в 1 и разбор
const mateFen = encodeURIComponent("6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1");
await page.goto(`${BASE}/play?fen=${mateFen}`, { waitUntil: "networkidle0" });
check("Позиция из ссылки показана", await waitText(page, "Партия начнётся с этой позиции"));
await clickByText(page, "Начать партию");
await waitText(page, "Ваш ход");
await clickSquare(page, "play-board", "a1");
await clickSquare(page, "play-board", "a8");
check("Мат → победа", await waitText(page, "Победа!"));
check("Причина: мат", (await text(page)).includes("1-0 · мат"));
await page.screenshot({ path: `${OUT}/s2-02-win.png` });

// сохранилась ли партия на сервере
const saved = await page.evaluate(async () => {
  const r = await fetch("/api/auth/refresh", { method: "POST" });
  const { accessToken } = await r.json();
  const g = await fetch("/api/games?limit=5", { headers: { Authorization: `Bearer ${accessToken}` } });
  return g.json();
});
check(
  "Партии сохранены на сервере (победа и сдача)",
  saved.total === 2 &&
    saved.items[1].termination === "resignation" && saved.items[0].result === "1-0" && saved.items[0].termination === "checkmate",
  JSON.stringify(saved.items.map((i) => [i.result, i.termination, i.status])),
);

// ───────── Анализ партии ─────────
await clickByText(page, "Разобрать партию");
await page.waitForFunction(() => location.pathname === "/analysis", { timeout: 10000 });
check("Переход в анализ партии", await waitText(page, "Разобрать партию"));
// кнопка активна только когда движок загрузился
await page.waitForFunction(
  () => [...document.querySelectorAll("button")].some((b) => b.innerText.includes("Разобрать партию") && !b.disabled),
  { timeout: 20000 },
);
await clickByText(page, "Разобрать партию");
check(
  "Разбор завершён",
  await page.waitForSelector('[data-testid="accuracy-white"]', { timeout: 30000 }).then(() => true, () => false),
);
const accW = await page.$eval('[data-testid="accuracy-white"]', (e) => e.textContent).catch(() => null);
check("Точность белых 100% (единственный ход — мат)", accW === "100.0%", accW ?? "");
const reviewSaved = await page.evaluate(async () => {
  const r = await fetch("/api/auth/refresh", { method: "POST" });
  const { accessToken } = await r.json();
  const g = await fetch("/api/games?limit=1", { headers: { Authorization: `Bearer ${accessToken}` } });
  return (await g.json()).items[0].accuracy;
});
check("Разбор сохранён на сервере", reviewSaved === 100, String(reviewSaved));

// ───────── Свободный анализ ─────────
await page.goto(`${BASE}/analysis`, { waitUntil: "networkidle0" });
await page.waitForFunction(() => /глубина \d+/.test(document.body.innerText), { timeout: 20000 }).catch(() => {});
check("Движок считает (видна глубина)", /глубина \d+/.test(await text(page)));
await page.waitForFunction(() => document.querySelectorAll('[data-testid="engine-lines"] li').length === 2, { timeout: 20000 }).catch(() => {});
check("Две линии движка", (await page.$$eval('[data-testid="engine-lines"] li', (l) => l.length)) === 2);

await clickSquare(page, "analysis-board", "e2");
await clickSquare(page, "analysis-board", "e4");
await clickSquare(page, "analysis-board", "e7");
await clickSquare(page, "analysis-board", "e5");
await sleep(300);
check("Ходы появились в дереве", (await page.$eval('[data-testid="tree-view"]', (e) => e.innerText)).includes("1.e4e5") ||
  (await page.$eval('[data-testid="tree-view"]', (e) => e.innerText.replace(/\s/g, ""))).includes("1.e4e5"));
// вариант: назад и другой ход
await page.keyboard.press("ArrowLeft");
await sleep(150);
await clickSquare(page, "analysis-board", "c7");
await clickSquare(page, "analysis-board", "c5");
await sleep(300);
const treeText = await page.$eval('[data-testid="tree-view"]', (e) => e.innerText.replace(/\s/g, ""));
check("Вариант добавлен в скобках", treeText.includes("(1…c5)"), treeText);
await page.keyboard.press("Home");
await sleep(150);
const atStart = await page.evaluate(() => !document.querySelector('[data-testid="tree-view"] button.bg-brand-600'));
check("Home — к начальной позиции", atStart);

// импорт PGN
await clickByText(page, "Загрузить FEN/PGN");
await page.type('[data-testid="import-text"]', "1. f3 e5 2. g4 Qh4# 0-1");
await page.click('[data-testid="import-submit"]');
check("PGN загружен, мат распознан", await waitText(page, "Мат"));
await page.screenshot({ path: `${OUT}/s2-03-analysis-mate.png` });

// разбор детского мата
await clickByText(page, "Загрузить FEN/PGN");
await page.type('[data-testid="import-text"]', "1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#");
await page.click('[data-testid="import-submit"]');
await sleep(300);
await clickByText(page, "Разобрать партию");
await page.waitForSelector('[data-testid="accuracy-white"]', { timeout: 40000 }).catch(() => {});
const verdictOk = await page.evaluate(() => document.body.innerText.includes("Nf6") && document.body.innerText.includes("Зевок"));
check("Разбор нашёл зевок Nf6", verdictOk);
await page.evaluate(() => {
  [...document.querySelectorAll('[data-testid="review-panel"] li button')].find((b) => b.innerText.includes("Nf6"))?.click();
});
check("Вердикт по ходу с лучшим ходом", await waitText(page, "лучше было"));
await page.screenshot({ path: `${OUT}/s2-04-review.png` });

// ───────── Редактор ─────────
await page.goto(`${BASE}/editor`, { waitUntil: "networkidle0" });
check("Редактор: стартовая позиция корректна", await waitText(page, "Позиция корректна"));
await clickByText(page, "Очистить");
await sleep(200);
check("Пустая доска некорректна", (await page.$eval('[data-testid="position-status"]', (e) => e.innerText)).includes("короля"));
const place = async (piece, square) => {
  await page.click(`button[aria-label="Фигура ${piece}"]`);
  await clickSquare(page, "editor-board", square);
  await page.click(`button[aria-label="Фигура ${piece}"]`); // снять выбор
};
await place("wK", "e1");
await place("bK", "e8");
await place("wR", "h1");
await place("wP", "e2");
await page.evaluate(() => {
  const label = [...document.querySelectorAll("label")].find((l) => l.innerText.trim() === "Белые O-O");
  label.querySelector("input").click();
});
await sleep(200);
check("Расстановка через палитру корректна", (await page.$eval('[data-testid="position-status"]', (e) => e.innerText)).includes("корректна"));
const fenNow = await page.$eval("#fen-input", (e) => e.value);
check("FEN собран верно (рокировка K)", fenNow === "4k3/8/8/8/8/8/4P3/4K2R w K - 0 1", fenNow);
const qDisabled = await page.evaluate(() => {
  const label = [...document.querySelectorAll("label")].find((l) => l.innerText.includes("Белые O-O-O"));
  return label.querySelector("input").disabled;
});
check("Невозможная рокировка O-O-O заблокирована", qDisabled);

await clickByText(page, "Сохранить позицию");
await page.type('input[placeholder="Например: Мат ладьёй"]', "Ладья и пешка");
await page.evaluate(() => {
  [...document.querySelectorAll('[role="dialog"] button')].find((b) => b.innerText.includes("Сохранить")).click();
});
await page.waitForSelector('[data-testid="saved-positions"]', { timeout: 8000 }).catch(() => {});
check("Позиция сохранена и в списке", (await text(page)).includes("Ладья и пешка"));
await page.screenshot({ path: `${OUT}/s2-05-editor.png` });

await clickByText(page, "Анализировать");
await page.waitForFunction(() => location.pathname === "/analysis", { timeout: 10000 });
await sleep(800);
const hasRookOnH1 = await page.$eval("#analysis-board-square-h1", (e) => e.innerHTML.length > 200);
check("Из редактора в анализ с той же позицией", hasRookOnH1);

// ───────── Кабинет и мобильная версия ─────────
await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle0" });
await page.waitForSelector('[data-testid="recent-games"]', { timeout: 8000 }).catch(() => {});
const recent = await page.$$eval('[data-testid="recent-games"] li', (l) => l.length).catch(() => 0);
check("Последние партии в кабинете", recent === 2, String(recent));

const m = await newPage(390, 844);
for (const path of ["/play", "/analysis", "/editor"]) {
  await m.goto(`${BASE}${path}`, { waitUntil: "networkidle0" });
  await sleep(1200);
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check(`Мобильный ${path} без горизонтального скролла`, !overflow);
  await m.screenshot({ path: `${OUT}/s2-mobile${path.replace("/", "-")}.png`, fullPage: true });
}

const unexpected = errors.filter((e) => !/status of (401|404|409)/.test(e));
check("Нет ошибок в консоли", unexpected.length === 0, unexpected.slice(0, 3).join(" | "));

await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
