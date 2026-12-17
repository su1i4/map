# Прогресс и план (для продолжения работы)

Пользователь: Сулайман, пишет по-русски, неформально. Лимит Claude ограничен: работать шагами,
после КАЖДОГО законченного шага — `git add -A && git commit`. При продолжении начинать с `git log` и этого файла.

## Перед работой (окружение сбрасывается)
```bash
su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D /var/pgdata -l /var/pgdata/log -o '-p 5432 -k /tmp' start"
# если /var/pgdata нет: useradd postgres; initdb -U postgres --auth=trust; ALTER USER postgres PASSWORD 'postgres';
#   CREATE DATABASE chess; CREATE DATABASE chess_test; затем migration:run в обе (см. README)
cd backend && npm run build && (node dist/main.js > /tmp/api.log 2>&1 &)
cd frontend && npm run build && (PORT=3000 npx next start > /tmp/web.log 2>&1 &)   # останавливать: pkill -f next-server
```
Браузерные тесты: /home/claude/e2e (там node_modules), копировать туда e2e/*.mjs, SEED_CSV=/home/claude/e2e/puzzles-seed.csv.
Правила: Next 16 — читать node_modules/next/dist/docs; React-хуки линтер строгий (без setState в эффектах, без мутации ref в рендере).
Проверка этапа: tsc + eslint + юнит + e2e бэка + браузер (новые + старые сценарии) + чистая установка в /tmp/clean + zip → SendUserFile.

## Готово
- [x] Этап 1 — авторизация
- [x] Этап 2 — доска, Stockfish, игра, анализ, разбор, редактор
- [x] Этап 3 — задачи (Lichess импорт, тренажёр, Glicko-2, задача дня)
- [x] Этап 4 — уроки (20 уроков, 7 типов шагов, админка). Браузер: stage4.mjs нужен BACKEND_DIR (назначает роль через npm run user:role)
- [x] Этап 5 — прогресс (SRS-повтор, избранное, история, аналитика, достижения, тест уровня). Браузер: stage5.mjs (psql к базе chess)

## Этап 4 — обучение (ГОТОВ)
Бэк готов (80 e2e). Контент: backend/seed/lessons/build-lessons.cjs → lessons.json → npm run lessons:seed. Роль: npm run user:role -- --email X --role admin
Бэк:
- [x] Сущности: Level(0–6) → Course → Lesson (order, slug, title, isPremium, published) → steps jsonb; LessonProgress (user, lesson, status, score, completedAt, stepIndex); UserXp (xp)
- [x] Типы шагов (валидация на сервере class-validator/zod-подобно, позиции через chess.js):
  theory {text, fen?, arrows?, highlights?}; demo {fen, moves[], comments[]}; findMove {fen, solutions[], replies?, hint, explanation};
  choice {question, fen?, options[], correct}; clickSquares {fen, prompt, squares[]}; placePieces {fen, piece, targetSquares[]};
  playOut {fen, goal: 'mate'|'win'|'draw', maxMoves, engineLevel}; quiz = набор findMove/choice с порогом 70%
- [x] API: GET /learn (карта уровней с прогрессом), GET /learn/lessons/:slug, POST /learn/lessons/:id/steps/:i/check (проверка на сервере для findMove/choice/clickSquares/placePieces), POST /learn/lessons/:id/complete; открытие следующего урока
- [x] Админ: роль content_manager/admin (RolesGuard), CRUD курсов/уроков/шагов, publish, валидация позиций; CLI для назначения роли
- [x] Контент: уровень 0 (ходы фигур, шах/мат/пат, рокировка, взятие на проходе, превращение, ценность) и уровень 1 (мат в 1, линейный мат, защита от шаха, висящие фигуры, принципы дебюта) — 15–20 уроков в seed JSON, позиции проверить chess.js (+Stockfish для findMove)
- [x] e2e тесты
Фронт:
- [x] /learn — карта уровней/курсов с прогрессом и замками
- [x] /learn/[slug] — плеер урока по шагам (все типы), прогресс-бар, XP, итог
- [x] /admin/lessons — список + визуальный редактор шагов (доска для fen, стрелки, ходы), предпросмотр
- [x] браузерные сценарии stage4.mjs, скриншоты

## Этап 5 — прогресс (ГОТОВ)
Бэк: src/progress (activity/reviews/favorites/progress services, srs.ts, achievements.ts, analytics.ts), puzzles/placement.*; 91 e2e.
Фронт: /review, /progress, /history, /favorites, /onboarding; FavoriteButton; панель «Сегодня»; AchievementToaster.
- [x] Повтор ошибок (SM-2): проваленные задачи, ошибки уроков, зевки из разобранных партий; очередь к повторению
- [x] Избранное (задачи, позиции, партии, уроки) + коллекции
- [x] История (партии, задачи, уроки) с фильтрами
- [x] Аналитика: карта навыков, точность по стадиям, рекомендации; XP, уровни, серии, 24 достижения
- [x] Тест уровня при регистрации (онбординг)

## Этап 6 — В РАБОТЕ
Сделано: бэкенд подписки (src/billing, 10 e2e), фронт тарифов/оплаты/промокодов/лимитов, инфраструктура i18n.
i18n: next-intl без префикса в URL, язык в cookie NEXT_LOCALE (src/i18n/request.ts), корневой layout: Suspense → IntlRoot.
Тексты: src/i18n/catalog/*.ts, каждая строка — тройка [ru, ky, en] (TS не даст пропустить перевод).
Ошибки API: useErrorText() из shared/lib/messages. Даты: useLocaleTag(). Переключатель: features/locale-switcher.
Перевод экранов ГОТОВ (все пользовательские экраны), errorMessage() удалён, даты через useFormat() (src/i18n/format.ts, кыргызский без Intl).
ОСТАНОВЛЕНО ЗДЕСЬ (17.12, 12:55): исправлены переполнения на телефоне (pricing min-w-0, learn-map course-card min-w-0) — пересобрать фронт и прогнать e2e/stage6.mjs.
Осталось в stage6: «Урок Premium-курса закрыт» — бэк проверяет замок раньше Premium; сделать проверку Premium ДО замка
(learn.service lesson()/accessible()), а в stage6 брать курс уровня 0 (ORDER BY level ASC LIMIT 1).
Дальше: e2e бэка, все браузерные сценарии (run, stage2..6; stage3 тест «theme-group» теперь по ключу), чистая установка, README (этап 6), zip, отчёт.
Админка (уроки, промокоды) и содержимое уроков из базы — только русский (осознанно).

## Этап 6 — план
- i18n: next-intl, ru/ky/en, переключатель языка, messages.ts → файлы переводов; бэк отдаёт коды (уже)
- Подписка: plans (free/premium), subscriptions (user, plan, status, periodEnd), лимиты Free (задачи в день, разборы партий в день, уроки уровней 3+ premium), промокоды (код, скидка/дни, лимит использований, срок)
- PaymentProvider интерфейс + MockProvider (checkout → webhook подтверждения), страница тарифов, /billing; e2e

## Этап 6 — монетизация и запуск
- [ ] i18n ru/ky/en (next-intl)
- Вход через Google/Telegram НЕ делать — пользователь решил: только email (уже есть)
- [ ] Подписка Free/Premium, лимиты, промокоды; платёжный провайдер через абстракцию (мок для тестов; реальный — когда будет мерчант)
