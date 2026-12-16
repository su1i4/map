// Этап 4: обучение и админка уроков. Нужны бэк, фронт и загруженные уроки (npm run lessons:seed).
// Запуск: CHROME_PATH=... node stage4.mjs   (ADMIN_EMAIL — опционально, иначе создаётся через API + psql недоступен)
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
  args: ["--no-sandbox", "--disable-gpu"],
});
const errors = [];
async function newPage(ctx, width = 1280, height = 900) {
  const p = await ctx.newPage();
  await p.setViewport({ width, height });
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  p.on("pageerror", (e) => errors.push(String(e)));
  return p;
}
const ctx = await browser.createBrowserContext();
const page = await newPage(ctx);
const text = () => page.evaluate(() => document.body.innerText);
const waitText = (s, timeout = 15000) =>
  page.waitForFunction((t) => document.body.innerText.includes(t), { timeout }, s).then(() => true, () => false);
const clickSquare = async (sq) => {
  const box = await (await page.$(`#lesson-board-square-${sq}`)).boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
};
const stepType = () => page.$eval('[data-testid="lesson-step"]', (e) => e.dataset.stepType);
const next = async () => {
  await page.click('[data-testid="next-step"]');
  await sleep(250);
};
const choose = (label) =>
  page.evaluate((l) => {
    [...document.querySelectorAll('[data-testid="choice-option"]')].find((b) => b.innerText.trim() === l).click();
  }, label);

const email = `stage4_${Date.now()}@chess.kg`;
await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await page.evaluate(async (email) => {
  await fetch("/api/auth/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "Shahmat2026", displayName: "Ученик" }),
  });
}, email);

// ───────── Карта ─────────
await page.goto(`${BASE}/learn`, { waitUntil: "networkidle0" });
check("Карта обучения открылась", await waitText("Обучение"));
check("Уровень 0 и курс «Как ходят фигуры»", (await text()).includes("Как ходят фигуры"));
const statuses = await page.$$eval("li[data-slug]", (l) => l.map((e) => `${e.dataset.slug}:${e.dataset.status}`));
check("Первый урок открыт, остальные закрыты", statuses[0] === "board:available" && statuses.slice(1).every((s) => s.endsWith("locked")), statuses.slice(0, 3).join(" "));
await page.screenshot({ path: `${OUT}/s4-01-map.png`, fullPage: true });

// ───────── Урок «Шахматная доска» ─────────
await page.click('[data-testid="continue-learning"]');
await page.waitForSelector('[data-testid="lesson-step"]', { timeout: 15000 });
check("Урок открылся на шаге 1", (await page.$eval('[data-testid="step-counter"]', (e) => e.innerText)) === "1/6");
await next();
await next();
check("Шаг 3 — вопрос", (await stepType()) === "choice");
const nextDisabled = await page.$eval('[data-testid="next-step"]', (b) => b.disabled);
check("«Дальше» заблокирована до ответа", nextDisabled);
await choose("100"); // специально ошибаемся
check("Неверный ответ отмечен", await page.$eval('[data-testid="step-feedback"]', (e) => e.dataset.ok === "false"));
await next();
check("Шаг 4 — отметить поля", (await stepType()) === "clickSquares");
await clickSquare("e4");
await page.click('[data-testid="check-squares"]');
check("Поле e4 — верно", await page.$eval('[data-testid="step-feedback"]', (e) => e.dataset.ok === "true"));
await page.screenshot({ path: `${OUT}/s4-02-click-squares.png` });
await next();
await clickSquare("a1");
await clickSquare("h1");
await page.click('[data-testid="check-squares"]');
await next();
await choose("d1");
await page.click('[data-testid="finish-lesson"]');
await page.waitForSelector('[data-testid="lesson-result"]', { timeout: 10000 });
const resText = await page.$eval('[data-testid="lesson-result"]', (e) => e.innerText);
check("Урок пройден с 75% (одна ошибка из 4)", resText.includes("Урок пройден") && resText.includes("75%"), resText.replace(/\n/g, " | "));
check("Начислено 10 XP", (await page.$eval('[data-testid="xp-gained"]', (e) => e.innerText)).includes("+10 XP"));
await page.screenshot({ path: `${OUT}/s4-03-result.png` });

// ───────── Следующий урок открылся, findMove ─────────
await page.goto(`${BASE}/learn`, { waitUntil: "networkidle0" });
const st2 = await page.$$eval("li[data-slug]", (l) => l.slice(0, 2).map((e) => e.dataset.status));
check("После прохождения открылся следующий урок", st2[0] === "completed" && st2[1] === "available", st2.join(" "));
check("XP на карте", (await page.$eval('[data-testid="xp"]', (e) => e.innerText)).includes("10 XP"));

// урок «Пешка»: доступен только по порядку → проверяем замок через прямую ссылку
await page.goto(`${BASE}/learn/pawn`, { waitUntil: "networkidle0" });
check("Закрытый урок по прямой ссылке не открывается", await waitText("пока закрыт"));

const unexpected = errors.filter((e) => !/status of (401|403|404|409)/.test(e));
check("Нет ошибок в консоли", unexpected.length === 0, unexpected.slice(0, 3).join(" | "));
await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
