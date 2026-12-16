// Этап 4: обучение и админка уроков. Нужны бэк, фронт и загруженные уроки (npm run lessons:seed).
// Запуск: CHROME_PATH=... node stage4.mjs   (ADMIN_EMAIL — опционально, иначе создаётся через API + psql недоступен)
import puppeteer from "puppeteer-core";
import { execSync } from "node:child_process";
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
  const el = await page.$(`#lesson-board-square-${sq}`);
  await el.scrollIntoView();
  const box = await el.boundingBox();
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

// ───────── Обычный ученик не попадает в админку ─────────
await page.goto(`${BASE}/admin/learn`, { waitUntil: "networkidle0" });
check("Ученику админка недоступна", await waitText("доступен только"));
// ошибка 400 при сохранении урока в админке ниже — ожидаемая (проверяем, что сервер её показывает)
const allowed400 = 1;

// ───────── Админка ─────────
const adminEmail = `admin_${Date.now()}@chess.kg`;
const actx = await browser.createBrowserContext();
const admin = await newPage(actx);
admin.on("dialog", (d) => void d.accept(`e2e-lesson-${Date.now()}`));
await admin.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await admin.evaluate(async (email) => {
  await fetch("/api/auth/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "Shahmat2026", displayName: "Админ" }),
  });
  await fetch("/api/auth/logout", { method: "POST" });
}, adminEmail);
const backendDir = process.env.BACKEND_DIR ?? new URL("../backend", import.meta.url).pathname;
execSync(`npm run -s user:role -- --email ${adminEmail} --role admin`, { cwd: backendDir, stdio: "ignore" });
await admin.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await admin.type('input[type="email"]', adminEmail);
await admin.type('input[type="password"]', "Shahmat2026");
await admin.click('button[type="submit"]');
await admin.waitForSelector('[data-testid="admin-link"]', { timeout: 10000 });
check("Админу видна ссылка «Админка»", true);
const atext = () => admin.evaluate(() => document.body.innerText);
const aClick = (label) =>
  admin.evaluate((l) => {
    const el = [...document.querySelectorAll("button, a")].find((b) => b.innerText.trim().includes(l));
    if (!el) throw new Error(`Нет кнопки «${l}»`);
    el.click();
  }, label);
const aSquare = async (board, sq) => {
  const el = await admin.$(`#${board}-square-${sq}`);
  await el.scrollIntoView();
  const box = await el.boundingBox();
  await admin.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
};

await admin.goto(`${BASE}/admin/learn`, { waitUntil: "networkidle0" });
await admin.waitForSelector('[data-testid="admin-course"]');
check("Админка: 4 стартовых курса", (await admin.$$('[data-testid="admin-course"]')).length >= 4);
const inputs = await admin.$$("form input");
await inputs[0].type("Тестовый курс");
await inputs[1].type(`test-course-${Date.now()}`);
await aClick("Создать");
await admin.waitForFunction(() => document.body.innerText.includes("Тестовый курс"), { timeout: 8000 });
check("Курс создан (черновик)", (await atext()).includes("Черновик"));
// урок в последнем (новом) курсе
await admin.evaluate(() => {
  const courses = [...document.querySelectorAll('[data-testid="admin-course"]')];
  [...courses[courses.length - 1].querySelectorAll("button")].find((b) => b.innerText.includes("+ Урок")).click();
});
await admin.waitForSelector('[data-testid="lesson-title"]', { timeout: 10000 }).catch(async () => { console.log("PAGE:", admin.url(), (await atext()).replace(/\n/g, " | ").slice(0, 900)); });
check("Урок создан, открыт редактор", admin.url().includes("/admin/learn/"));

// шаг «Найди ход»: записываем решение на доске
await admin.select('select[aria-label="Тип нового шага"]', "findMove");
await admin.click('[data-testid="add-step"]');
await admin.waitForSelector("#admin-moves-square-d2");
await aClick("Очистить");
await aSquare("admin-moves", "d2");
await aSquare("admin-moves", "d4");
await new Promise((r) => setTimeout(r, 200));
check("Ход записан с доски", (await admin.$eval('[data-testid="recorded-moves"]', (e) => e.innerText)).includes("d4"));

// шаг «Отметь поля»
await admin.select('select[aria-label="Тип нового шага"]', "clickSquares");
await admin.click('[data-testid="add-step"]');
await admin.waitForSelector("#admin-squares-square-d5");
await aSquare("admin-squares", "d5");
check("Поле отмечено кликом", (await admin.$eval('[data-testid="picked-squares"]', (e) => e.innerText)).includes("d5"));
await admin.screenshot({ path: `${OUT}/s4-04-admin-editor.png`, fullPage: true });

// ошибка сервера: решение «Найди ход» без ходов
await admin.evaluate(() => [...document.querySelectorAll('[data-testid="step-card"] button')].find((b) => b.innerText.includes("Найди ход")).click());
await admin.waitForSelector("#admin-moves-square-d2");
await aClick("Очистить");
await admin.click('[data-testid="save-lesson"]');
await admin.waitForFunction(() => document.body.innerText.includes("Шаг 2"), { timeout: 8000 }).catch(() => {});
check("Ошибка сервера указывает на шаг 2", (await atext()).includes("Шаг 2"));
await aSquare("admin-moves", "e2");
await aSquare("admin-moves", "e4");
await admin.click('[data-testid="save-lesson"]');
check("После исправления урок сохраняется", await admin.waitForFunction(() => document.body.innerText.includes("Урок сохранён"), { timeout: 8000 }).then(() => true, () => false));

// предпросмотр
await aClick("Предпросмотр");
await admin.waitForSelector('[data-testid="step-counter"]', { timeout: 8000 });
check("Предпросмотр урока из 3 шагов", (await admin.$eval('[data-testid="step-counter"]', (e) => e.innerText)) === "1/3");

let skip400 = allowed400;
const unexpected = errors.filter((e) => {
  if (/status of (401|403|404|409)/.test(e)) return false;
  if (/status of 400/.test(e) && skip400 > 0) {
    skip400--;
    return false;
  }
  return true;
});
check("Нет ошибок в консоли", unexpected.length === 0, unexpected.slice(0, 3).join(" | "));
await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
