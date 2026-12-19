import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = new URL("./shots", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const results = [];
function check(name, cond, extra = "") {
  results.push({ name, ok: !!cond, extra });
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  — " + extra : ""}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const email = `e2e${Date.now()}@chess.kg`;
const PASSWORD = "Shahmat2026";

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-gpu"],
});
const ctx = await browser.createBrowserContext();
const consoleErrors = [];

async function newPage(width = 1280, height = 860) {
  const p = await ctx.newPage();
  await p.setViewport({ width, height });
  p.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text());
  });
  p.on("pageerror", (e) => consoleErrors.push(String(e)));
  return p;
}
async function waitPath(page, path, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const u = new URL(page.url());
    if (u.pathname === path) return u;
    await sleep(100);
  }
  return new URL(page.url());
}
async function clearAndType(page, handle, value) {
  await handle.click();
  await page.keyboard.down("Control");
  await page.keyboard.press("KeyA");
  await page.keyboard.up("Control");
  await page.keyboard.press("Backspace");
  await handle.type(value);
}
const text = (page) => page.evaluate(() => document.body.innerText);

// 1. Лендинг
const page = await newPage();
await page.goto(BASE, { waitUntil: "networkidle0" });
check("Лендинг открывается", (await text(page)).includes("От первого хода"));
await page.screenshot({ path: `${OUT}/01-landing.png` });

// 2. Гость на /dashboard → /login?next=/dashboard
await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle0" });
let u = await waitPath(page, "/login");
check("Гостя с /dashboard уводит на /login", u.pathname === "/login" && u.searchParams.get("next") === "/dashboard", u.href);

// 3. Регистрация: клиентская валидация
await page.goto(`${BASE}/register`, { waitUntil: "networkidle0" });
await page.waitForSelector("form");
await page.click('button[type="submit"]');
await sleep(300);
let t = await text(page);
check("Пустая форма → ошибки полей", t.includes("Имя должно быть") && t.includes("Введите email") && t.includes("не короче 8"));
await page.type('input[autocomplete="nickname"]', "Сулайман");
await page.type('input[type="email"]', email);
const pw = await page.$$('input[type="password"]');
await pw[0].type("onlyletters");
await pw[1].type("different1");
await page.click('button[type="submit"]');
await sleep(300);
t = await text(page);
check("Слабый пароль и несовпадение", t.includes("буквы и цифры") && t.includes("Пароли не совпадают"));
await page.screenshot({ path: `${OUT}/02-register-errors.png` });

// 4. Успешная регистрация
await clearAndType(page, pw[0], PASSWORD);
await clearAndType(page, pw[1], PASSWORD);
await page.click('button[type="submit"]');
// После регистрации — выбор уровня (этап 5); «Пропустить» ведёт туда, куда шли
u = await waitPath(page, "/onboarding");
check("Регистрация → выбор уровня", u.pathname === "/onboarding");
await page.waitForSelector('[data-testid="path-skip"]', { timeout: 8000 });
await page.click('[data-testid="path-skip"]');
u = await waitPath(page, "/dashboard");
await page.waitForFunction(() => document.body.innerText.includes("Привет"), { timeout: 8000 }).catch(() => {});
t = await text(page);
check("Регистрация → кабинет с именем", u.pathname === "/dashboard" && t.includes("Привет, Сулайман"));
await page.screenshot({ path: `${OUT}/03-dashboard.png` });

// 5. Перезагрузка — сессия восстанавливается по refresh-cookie
await page.reload({ waitUntil: "networkidle0" });
await page.waitForFunction(() => document.body.innerText.includes("Привет"), { timeout: 8000 }).catch(() => {});
check("После F5 остаёмся залогинены", (await text(page)).includes("Привет, Сулайман") && new URL(page.url()).pathname === "/dashboard");
const cookies = await ctx.cookies(BASE + "/api/auth");
const rt = cookies.find((c) => c.name === "rt");
check("refresh-cookie httpOnly + Strict + path /api/auth", rt && rt.httpOnly && rt.sameSite === "Strict" && rt.path === "/api/auth");
const jsCookie = await page.evaluate(() => document.cookie);
check("Токен не виден из JS", !jsCookie.includes("rt="));

// 6. Залогиненного с /login уводит в кабинет
await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
u = await waitPath(page, "/dashboard");
check("Залогиненного с /login уводит в /dashboard", u.pathname === "/dashboard");

// 7. Две вкладки одновременно загружаются (гонка refresh) и logout синхронизируется
const page2 = await newPage();
const page3 = await newPage();
await Promise.all([
  page2.goto(`${BASE}/dashboard`, { waitUntil: "networkidle0" }),
  page3.goto(`${BASE}/dashboard`, { waitUntil: "networkidle0" }),
]);
// Фоновая вкладка показывает потоковый контент только когда её видно (rAF не идёт) — как у живого пользователя,
// переключаемся на каждую.
for (const p of [page2, page3]) {
  await p.bringToFront();
  await p.waitForFunction(() => document.body.innerText.includes("Привет"), { timeout: 8000 }).catch(() => {});
}
check(
  "Две вкладки параллельно — обе залогинены",
  (await text(page2)).includes("Привет") && (await text(page3)).includes("Привет"),
);
await page.bringToFront();
await page.reload({ waitUntil: "networkidle0" });
await page.waitForFunction(() => document.body.innerText.includes("Привет"), { timeout: 8000 }).catch(() => {});
check("Первая вкладка после этого тоже жива", (await text(page)).includes("Привет"));

await page.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find((b) => b.innerText.includes("Выйти"));
  if (!btn) throw new Error("Кнопка Выйти не найдена");
  btn.click();
});
u = await waitPath(page, "/login");
const u2 = await waitPath(page2, "/login");
check("Выход → /login", u.pathname === "/login");
check("Другая вкладка тоже вышла (BroadcastChannel)", u2.pathname === "/login", u2.href);
await page2.close();
await page3.close();

// 8. После выхода — refresh не работает
await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle0" });
u = await waitPath(page, "/login");
check("После выхода /dashboard снова закрыт", u.pathname === "/login");

// 9. Неверный пароль
await page.goto(`${BASE}/login?next=%2Fdashboard`, { waitUntil: "networkidle0" });
await page.waitForSelector('input[type="email"]');
await page.type('input[type="email"]', email);
await page.type('input[type="password"]', "WrongPass1");
await page.click('button[type="submit"]');
await page.waitForSelector('[role="alert"]', { timeout: 8000 }).catch(() => {});
t = await text(page);
check("Неверный пароль → сообщение", t.includes("Неверный email или пароль"));
await page.screenshot({ path: `${OUT}/04-login-error.png` });

// 10. Верный пароль → редирект на next
await clearAndType(page, await page.$('input[type="password"]'), PASSWORD);
await page.click('button[type="submit"]');
u = await waitPath(page, "/dashboard");
check("Вход → редирект на next", u.pathname === "/dashboard");

// 11. Открытый редирект запрещён
await page.evaluate(() => fetch("/api/auth/logout", { method: "POST" }));
await page.goto(`${BASE}/login?next=//evil.com`, { waitUntil: "networkidle0" });
await page.waitForSelector('input[type="email"]', { timeout: 8000 });
await page.type('input[type="email"]', email);
await page.type('input[type="password"]', PASSWORD);
await page.click('button[type="submit"]');
u = await waitPath(page, "/dashboard");
check("next=//evil.com игнорируется", u.host === new URL(BASE).host && u.pathname === "/dashboard", u.href);

// 12. Повторный email
await page.evaluate(() => fetch("/api/auth/logout", { method: "POST" }));
await page.goto(`${BASE}/register`, { waitUntil: "networkidle0" });
await page.waitForSelector("form input");
await page.type('input[autocomplete="nickname"]', "Дубль");
await page.type('input[type="email"]', email.toUpperCase());
const pw2 = await page.$$('input[type="password"]');
await pw2[0].type(PASSWORD);
await pw2[1].type(PASSWORD);
await page.click('button[type="submit"]');
await page.waitForFunction(() => document.body.innerText.includes("уже зарегистрирован"), { timeout: 8000 }).catch(() => {});
check("Повторный email → ошибка у поля", (await text(page)).includes("Этот email уже зарегистрирован"));

// 13. Мобильная вёрстка
const m = await newPage(390, 844);
await m.goto(BASE, { waitUntil: "networkidle0" });
await m.screenshot({ path: `${OUT}/05-mobile-landing.png`, fullPage: true });
const overflow = await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
check("Мобильный лендинг без горизонтального скролла", !overflow);
await m.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await m.waitForSelector('input[type="email"]', { timeout: 8000 });
await m.screenshot({ path: `${OUT}/06-mobile-login.png` });
check("Мобильный логин без горизонтального скролла", !(await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)));

// 14. 404
await m.goto(`${BASE}/nope`, { waitUntil: "networkidle0" });
check("404 страница", (await text(m)).includes("Страница не найдена"));

// Ожидаемые 401 (refresh гостя, неверный пароль, дубль) браузер пишет в консоль как ошибки сети — их отфильтровываем
console.log("console errors:", JSON.stringify(consoleErrors));
const unexpected = consoleErrors.filter((e) => !/status of (401|409)/.test(e) && !(/status of 404/.test(e)));
check("Нет неожиданных ошибок в консоли", unexpected.length === 0, unexpected.slice(0, 3).join(" | "));

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
