// Этап 6: языки ru/ky/en, тарифы и лимиты, промокоды, оплата через тестового провайдера, Premium-курсы.
// Нужны бэк (PAYMENT_PROVIDER=mock), фронт, задачи и уроки в базе, psql. Запуск: node stage6.mjs
import puppeteer from "puppeteer-core";
import { execSync } from "node:child_process";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = new URL("./shots", import.meta.url).pathname;
const BACKEND_DIR = process.env.BACKEND_DIR ?? new URL("../backend", import.meta.url).pathname;
const PG_URL = process.env.PG_URL ?? "postgres://postgres:postgres@localhost:5432/chess";
// BILLING=1 — проверять тарифы и оплату (бэк с BILLING_ENABLED=true, фронт собран с NEXT_PUBLIC_BILLING_ENABLED=true).
// По умолчанию тарифы выключены: проверяем, что всё бесплатно и страниц оплаты нет.
const BILLING = process.env.BILLING === "1";
mkdirSync(OUT, { recursive: true });

const results = [];
const check = (name, cond, extra = "") => {
  results.push({ name, ok: !!cond });
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  — " + extra : ""}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const psql = (sql) => execSync(`psql "${PG_URL}" -tAc "${sql.replace(/"/g, '\\"')}"`).toString().trim();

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

const text = () => page.evaluate(() => document.body.innerText);
const setLocale = (l) =>
  page.setCookie({ name: "NEXT_LOCALE", value: l, url: BASE });
/** Слова кириллицей на странице (кроме содержимого из базы: названия курсов и уроков) */
const cyrillic = async (allowed = []) => {
  const t = await text();
  const words = t.match(/[А-Яа-яЁё][А-Яа-яЁё-]+/g) ?? [];
  return [...new Set(words)].filter((w) => !allowed.some((a) => a.includes(w)));
};
const api = (path, method = "GET", body) =>
  page.evaluate(
    async (path, method, body) => {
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

// ───────── Языки на главной ─────────
await setLocale("en");
await page.goto(BASE, { waitUntil: "networkidle0" });
check("Главная на английском", (await text()).includes("From the first move"));
check("<html lang> = en", (await page.evaluate(() => document.documentElement.lang)) === "en");
check("Главная на английском без кириллицы", (await cyrillic(["Русский", "Кыргызча"])).length === 0, (await cyrillic(["Русский", "Кыргызча"])).join(","));
await page.screenshot({ path: `${OUT}/s6-01-landing-en.png` });

await page.select('[data-testid="locale-switcher"]', "ky");
await page.waitForFunction(() => document.body.innerText.includes("Биринчи жүрүштөн"), { timeout: 10000 }).catch(() => null);
check("Переключатель → кыргызский", (await text()).includes("Биринчи жүрүштөн"));
await page.reload({ waitUntil: "networkidle0" });
check("Язык сохраняется после перезагрузки", (await text()).includes("Биринчи жүрүштөн"));
await page.screenshot({ path: `${OUT}/s6-02-landing-ky.png` });

// ───────── Регистрация на английском ─────────
await setLocale("en");
const email = `stage6_${Date.now()}@chess.kg`;
await page.goto(`${BASE}/register`, { waitUntil: "networkidle0" });
check("Регистрация на английском", (await text()).includes("Create an account"));
await page.click('button[type="submit"]');
await page.waitForFunction(() => document.body.innerText.includes("Enter your email"), { timeout: 5000 }).catch(() => null);
check("Ошибки формы на английском", (await text()).includes("Enter your email"));
await page.type('input[name="displayName"]', "Stage Six");
await page.type('input[name="email"]', email);
await page.type('input[name="password"]', "Shahmat2026");
await page.type('input[name="confirmPassword"]', "Shahmat2026");
await page.click('button[type="submit"]');
await page.waitForSelector('[data-testid="onboarding"]', { timeout: 15000 });
check("Онбординг на английском", (await text()).includes("Where shall we start?"));
await page.click('[data-testid="path-rules"]');
await page.waitForFunction(() => location.pathname === "/learn", { timeout: 10000 }).catch(() => null);

// ───────── Все экраны на английском без кириллицы ─────────
const learn = await api("/learn");
const dbTexts = learn.body.levels.flatMap((l) =>
  l.courses.flatMap((c) => [c.title, c.description, ...c.lessons.flatMap((x) => [x.title, x.summary])]),
);
for (const [path, marker] of [
  ["/dashboard", "Choose where to start today"],
  ["/learn", "Level 1"],
  ["/puzzles", "Puzzles are matched to your rating"],
  ["/play", "Play the engine"],
  ["/analysis", "Load FEN/PGN"],
  ["/editor", "Board editor"],
  ["/progress", "Skill map"],
  ["/history", "Solved puzzles, played games and lessons"],
  ["/favorites", "Puzzles, games, positions and lessons you want to come back to"],
  ["/review", "Nothing to review"],
  ...(BILLING
    ? [
        ["/pricing", "No limits on puzzles and reviews"],
        ["/billing", "Free plan with daily limits"],
      ]
    : []),
]) {
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle0" });
  await page.waitForFunction((m) => document.body.innerText.includes(m), { timeout: 15000 }, marker).catch(() => null);
  const ok = (await text()).includes(marker);
  const ru = await cyrillic([...dbTexts, "Русский", "Кыргызча"]);
  check(`${path} на английском`, ok && ru.length === 0, ok ? ru.slice(0, 6).join(",") : "нет маркера");
}
await page.goto(`${BASE}/progress`, { waitUntil: "networkidle0" });
await page.screenshot({ path: `${OUT}/s6-03-progress-en.png`, fullPage: true });

// ───────── Кыргызский: несколько экранов ─────────
await setLocale("ky");
for (const [path, marker] of [
  ["/dashboard", "Бүгүн эмнеден баштайсыз"],
  ["/puzzles", "Тапшырмалар рейтингиңизге жараша тандалат"],
  ...(BILLING ? [["/pricing", "Тапшырмалар менен талдоолорго чек жок"]] : []),
]) {
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle0" });
  const ok = await page
    .waitForFunction((m) => document.body.innerText.includes(m), { timeout: 15000 }, marker)
    .then(() => true, () => false);
  check(`${path} на кыргызском`, ok);
}
await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle0" });
await page.screenshot({ path: `${OUT}/s6-04-dashboard-ky.png`, fullPage: true });

// Остальное — на русском (тексты сценария)
await setLocale("ru");
const uid = psql(`SELECT id FROM users WHERE email = '${email}'`);
const today = psql(`SELECT to_char(now() AT TIME ZONE 'Asia/Bishkek', 'YYYY-MM-DD')`);

// Первый урок первого курса — не закрыт последовательным замком
const courseId = psql(`SELECT id FROM courses WHERE published ORDER BY level, "order" LIMIT 1`);
const lessonSlug = psql(`SELECT slug FROM lessons WHERE course_id = '${courseId}' AND published ORDER BY "order" LIMIT 1`);

if (!BILLING) {
  // ───────── Тарифы выключены: всё бесплатно ─────────
  await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle0" });
  check("В шапке нет ссылки Premium", (await page.$('[data-testid="premium-link"]')) === null);
  for (const path of ["/pricing", "/billing", "/billing/mock-checkout", "/admin/promo"]) {
    const res = await page.goto(`${BASE}${path}`, { waitUntil: "networkidle0" });
    check(`${path} — 404`, res.status() === 404, String(res.status()));
  }
  const st = await api("/billing/status");
  check("API: тарифы выключены, оплата недоступна", st.body.enabled === false && (await api("/billing/plans")).status === 404);

  psql(`INSERT INTO usage_counters (user_id, day, kind, count) VALUES ('${uid}', '${today}', 'puzzles', 500)
        ON CONFLICT (user_id, day, kind) DO UPDATE SET count = 500`);
  await page.goto(`${BASE}/puzzles/train`, { waitUntil: "networkidle0" });
  check("Задачи без дневного лимита", await page.waitForSelector('[data-testid="puzzle-status"][data-phase="solving"]', { timeout: 15000 }).then(() => true, () => false));

  psql(`INSERT INTO usage_counters (user_id, day, kind, count) VALUES ('${uid}', '${today}', 'reviews', 500)
        ON CONFLICT (user_id, day, kind) DO UPDATE SET count = 500`);
  const g = await api("/games", "POST", { engineLevel: 2, userColor: "w" });
  await api(`/games/${g.body.id}/moves`, "PUT", { moves: ["f2f3", "e7e5", "g2g4", "d8h4"] });
  await page.goto(`${BASE}/analysis?game=${g.body.id}`, { waitUntil: "networkidle0" });
  await page.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => b.innerText.includes("Разобрать партию") && !b.disabled), { timeout: 30000 }).catch(() => null);
  await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.innerText.includes("Разобрать партию")).click());
  await sleep(3000);
  check("Разбор партии без лимита", (await page.$('[data-testid="upgrade-notice"]')) === null);

  psql(`UPDATE courses SET premium = true WHERE id = '${courseId}'`);
  await page.goto(`${BASE}/learn`, { waitUntil: "networkidle0" });
  await page.waitForSelector('[data-testid="course-card"][data-premium="1"]', { timeout: 10000 });
  check("На карте нет меток Premium", !(await text()).includes("Premium"));
  await page.goto(`${BASE}/learn/${lessonSlug}`, { waitUntil: "networkidle0" });
  check("Урок курса с пометкой premium открыт", await page.waitForSelector('[data-testid="lesson-step"]', { timeout: 15000 }).then(() => true, () => false));
  psql(`UPDATE courses SET premium = false WHERE id = '${courseId}'`);

  // ───────── Телефон ─────────
  await page.setViewport({ width: 390, height: 844 });
  await setLocale("ky");
  for (const path of ["/learn", "/dashboard", "/progress"]) {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle0" });
    await sleep(500);
    check(`${path} на телефоне без горизонтальной прокрутки`, !(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)));
  }
  await page.goto(`${BASE}/learn`, { waitUntil: "networkidle0" });
  await page.screenshot({ path: `${OUT}/s6-05-learn-mobile-ky.png`, fullPage: true });
} else {
// ───────── Лимиты бесплатного тарифа ─────────
psql(`INSERT INTO usage_counters (user_id, day, kind, count) VALUES ('${uid}', '${today}', 'puzzles', 20)
      ON CONFLICT (user_id, day, kind) DO UPDATE SET count = 20`);
await page.goto(`${BASE}/puzzles/train`, { waitUntil: "networkidle0" });
check("Лимит задач: предложение Premium", await page.waitForSelector('[data-testid="trainer-limit"]', { timeout: 10000 }).then(() => true, () => false));
await page.screenshot({ path: `${OUT}/s6-05-limit.png` });
await page.goto(`${BASE}/puzzles/train?mode=daily`, { waitUntil: "networkidle0" });
check("Задача дня доступна сверх лимита", await page.waitForSelector('[data-testid="puzzle-status"][data-phase="solving"]', { timeout: 15000 }).then(() => true, () => false));

psql(`INSERT INTO usage_counters (user_id, day, kind, count) VALUES ('${uid}', '${today}', 'reviews', 3)
      ON CONFLICT (user_id, day, kind) DO UPDATE SET count = 3`);
const g = await api("/games", "POST", { engineLevel: 2, userColor: "w" });
await api(`/games/${g.body.id}/moves`, "PUT", { moves: ["f2f3", "e7e5", "g2g4", "d8h4"] });
await page.goto(`${BASE}/analysis?game=${g.body.id}`, { waitUntil: "networkidle0" });
await page.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => b.innerText.includes("Разобрать партию") && !b.disabled), { timeout: 30000 }).catch(() => null);
await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.innerText.includes("Разобрать партию")).click());
check("Лимит разборов: предложение Premium", await page.waitForSelector('[data-testid="upgrade-notice"]', { timeout: 10000 }).then(() => true, () => false));

// ───────── Premium-курс ─────────
psql(`UPDATE courses SET premium = true WHERE id = '${courseId}'`);
await page.goto(`${BASE}/learn`, { waitUntil: "networkidle0" });
await page.waitForSelector('[data-testid="course-card"][data-premium="1"]', { timeout: 10000 });
check("На карте курс с меткой Premium", (await page.$eval('[data-testid="course-card"][data-premium="1"]', (e) => e.innerText)).includes("Premium"));
await page.goto(`${BASE}/learn/${lessonSlug}`, { waitUntil: "networkidle0" });
check("Урок Premium-курса закрыт", await page.waitForSelector('[data-testid="upgrade-notice"]', { timeout: 10000 }).then(() => true, () => false));

// ───────── Промокоды в админке ─────────
execSync(`npm run -s user:role -- --email ${email} --role admin`, { cwd: BACKEND_DIR, stdio: "ignore" });
psql(`DELETE FROM promo_codes WHERE code IN ('STAGE6PCT', 'STAGE6DAYS')`);
await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
// роль в токене — перелогин
await page.evaluate(() => fetch("/api/auth/logout", { method: "POST" }));
await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await page.type('input[name="email"]', email);
await page.type('input[name="password"]', "Shahmat2026");
await page.click('button[type="submit"]');
await page.waitForFunction(() => location.pathname !== "/login", { timeout: 15000 });
await page.goto(`${BASE}/admin/promo`, { waitUntil: "networkidle0" });
await page.waitForSelector('[data-testid="promo-code"]');
await page.type('[data-testid="promo-code"]', "stage6pct");
await page.$eval('[data-testid="promo-value"]', (e) => (e.value = ""));
await page.type('[data-testid="promo-value"]', "25");
await page.click('[data-testid="promo-create"]');
await page.waitForFunction(() => document.querySelector('[data-testid="promo-table"]')?.innerText.includes("STAGE6PCT"), { timeout: 8000 }).catch(() => null);
check("Админ создал промокод (в верхнем регистре)", (await page.$eval('[data-testid="promo-table"]', (e) => e.innerText)).includes("STAGE6PCT"));
await page.select('[data-testid="promo-kind"]', "days");
await page.$eval('[data-testid="promo-code"]', (e) => (e.value = ""));
await page.type('[data-testid="promo-code"]', "STAGE6DAYS");
await page.$eval('[data-testid="promo-value"]', (e) => (e.value = ""));
await page.type('[data-testid="promo-value"]', "7");
await page.click('[data-testid="promo-create"]');
await page.waitForFunction(() => document.querySelector('[data-testid="promo-table"]')?.innerText.includes("STAGE6DAYS"), { timeout: 8000 }).catch(() => null);
await page.screenshot({ path: `${OUT}/s6-06-admin-promo.png` });
// Обратно в ученики, чтобы проверить оплату как обычный пользователь
psql(`UPDATE users SET role = 'user' WHERE email = '${email}'`);
await page.evaluate(() => fetch("/api/auth/logout", { method: "POST" }));
await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await page.type('input[name="email"]', email);
await page.type('input[name="password"]', "Shahmat2026");
await page.click('button[type="submit"]');
await page.waitForFunction(() => location.pathname !== "/login", { timeout: 15000 });

// ───────── Оплата со скидкой ─────────
await page.goto(`${BASE}/pricing`, { waitUntil: "networkidle0" });
await page.waitForSelector('[data-testid="buy"]');
await page.click('[data-testid="period-month"]');
await page.type('[data-testid="promo-input"]', "stage6pct");
await page.click('[data-testid="promo-apply"]');
await page.waitForSelector('[data-testid="promo-ok"]', { timeout: 8000 }).catch(() => null);
const price = await page.$eval('[data-testid="price"]', (e) => e.innerText);
check("Цена со скидкой 25%: 299 вместо 399", price.includes("299") && price.includes("399"), price);
await page.screenshot({ path: `${OUT}/s6-07-pricing.png` });
await page.click('[data-testid="buy"]');
await page.waitForSelector('[data-testid="mock-checkout"]', { timeout: 15000 });
check("Страница тестовой оплаты", (await text()).includes("299"));
await page.screenshot({ path: `${OUT}/s6-08-mock-checkout.png` });
await page.click('[data-testid="mock-pay"]');
await page.waitForSelector('[data-testid="payment-result"]', { timeout: 15000 });
check("Оплата прошла", (await page.$eval('[data-testid="payment-result"]', (e) => e.dataset.status)) === "succeeded");
check("Тариф Premium", (await page.$eval('[data-testid="plan-card"]', (e) => e.dataset.plan)) === "premium");
check("Платёж в истории", (await page.$eval('[data-testid="payments"]', (e) => e.innerText)).includes("299"));

// Промокод на дни продлевает
const before = psql(`SELECT premium_until FROM subscriptions WHERE user_id = '${uid}'`);
await page.type('[data-testid="redeem-input"]', "STAGE6DAYS");
await page.click('[data-testid="redeem"]');
await page.waitForFunction(() => document.body.innerText.includes("Промокод активирован"), { timeout: 8000 }).catch(() => null);
const after = psql(`SELECT premium_until FROM subscriptions WHERE user_id = '${uid}'`);
const added = (new Date(after) - new Date(before)) / 86_400_000;
check("Промокод на 7 дней продлил Premium", Math.abs(added - 7) < 0.01, String(added));
await page.screenshot({ path: `${OUT}/s6-09-billing.png`, fullPage: true });
// Повторно тот же код — ошибка
await page.type('[data-testid="redeem-input"]', "STAGE6DAYS");
await page.click('[data-testid="redeem"]');
await page.waitForFunction(() => document.body.innerText.includes("уже использовали"), { timeout: 8000 }).catch(() => null);
check("Повторный промокод — понятная ошибка", (await text()).includes("уже использовали"));

// ───────── После оплаты лимитов нет, курс открыт ─────────
await page.goto(`${BASE}/puzzles/train`, { waitUntil: "networkidle0" });
check("Premium: задачи сверх лимита", await page.waitForSelector('[data-testid="puzzle-status"][data-phase="solving"]', { timeout: 15000 }).then(() => true, () => false));
await page.goto(`${BASE}/learn/${lessonSlug}`, { waitUntil: "networkidle0" });
check("Premium: урок курса открыт", await page.waitForSelector('[data-testid="lesson-step"]', { timeout: 15000 }).then(() => true, () => false));
psql(`UPDATE courses SET premium = false WHERE id = '${courseId}'`);

// ───────── Телефон ─────────
await page.setViewport({ width: 390, height: 844 });
await setLocale("ky");
await page.goto(`${BASE}/pricing`, { waitUntil: "networkidle0" });
await page.waitForSelector('[data-testid="pricing"]');
check("Тарифы на телефоне без горизонтальной прокрутки", !(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)));
await page.screenshot({ path: `${OUT}/s6-10-pricing-mobile-ky.png`, fullPage: true });
}

const unexpected = errors.filter((e) => !/status of (400|401|403|404|409)/.test(e));
check("Нет ошибок в консоли", unexpected.length === 0, unexpected.slice(0, 3).join(" | "));
await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
