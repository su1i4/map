/** Тексты ошибок по кодам API. Позже переедут в next-intl (ru/ky/en). */
const ERROR_MESSAGES: Record<string, string> = {
  EMAIL_TAKEN: "Этот email уже зарегистрирован",
  INVALID_CREDENTIALS: "Неверный email или пароль",
  ACCOUNT_LOCKED: "Слишком много неудачных попыток. Аккаунт временно заблокирован",
  TOO_MANY_REQUESTS: "Слишком много запросов. Подождите минуту",
  INVALID_EMAIL: "Некорректный email",
  PASSWORD_TOO_SHORT: "Пароль должен быть не короче 8 символов",
  PASSWORD_TOO_LONG: "Пароль слишком длинный (максимум 128 символов)",
  PASSWORD_TOO_WEAK: "Пароль должен содержать буквы и цифры",
  INVALID_PASSWORD: "Введите пароль",
  INVALID_DISPLAY_NAME: "Имя должно быть от 2 до 50 символов",
  VALIDATION_FAILED: "Проверьте правильность заполнения полей",
  NETWORK_ERROR: "Нет соединения с сервером. Проверьте интернет",
  SERVER_ERROR: "Ошибка сервера. Попробуйте позже",
  UNAUTHORIZED: "Сессия истекла, войдите снова",
  INVALID_FEN: "Некорректная позиция",
  POSITION_IS_GAME_OVER: "В этой позиции партия уже закончена",
  ILLEGAL_MOVE: "Нелегальный ход",
  GAME_NOT_FOUND: "Партия не найдена",
  GAME_FINISHED: "Партия уже закончена",
  POSITIONS_LIMIT: "Достигнут лимит сохранённых позиций (500)",
  INVALID_TITLE: "Введите название до 80 символов",
  NO_PUZZLES: "Задач по этой теме пока нет",
  ATTEMPT_FINISHED: "Эта задача уже завершена",
  ATTEMPT_OUT_OF_SYNC: "Позиция рассинхронизировалась. Откройте задачу заново",
  ATTEMPT_NOT_FOUND: "Задача не найдена",
  LESSON_NOT_FOUND: "Урок не найден",
  LESSON_LOCKED: "Этот урок пока закрыт — сначала пройдите предыдущий",
  COURSE_NOT_FOUND: "Курс не найден",
  SLUG_TAKEN: "Такой адрес (slug) уже занят",
  INVALID_STEPS: "В шагах урока есть ошибка",
  INVALID_SLUG: "Адрес: латиница, цифры и дефисы",
  FORBIDDEN: "Нет доступа",
  REVIEW_NOT_FOUND: "Карточка повторения не найдена",
  REVIEW_NOT_DUE: "Эту ошибку пока рано повторять",
  REVIEW_USE_PUZZLE_FLOW: "Задачу нужно решить в тренажёре",
  FAVORITE_TARGET_NOT_FOUND: "Объект не найден — возможно, он удалён",
  FAVORITES_LIMIT: "Достигнут лимит избранного (5000)",
  COLLECTION_NOT_FOUND: "Коллекция не найдена",
  COLLECTIONS_LIMIT: "Достигнут лимит коллекций (50)",
  FAVORITE_NOT_FOUND: "Не найдено в избранном",
  HINT_NOT_ALLOWED: "В тесте уровня подсказки недоступны",
  PLACEMENT_NOT_ACTIVE: "Тест уровня не начат",
  PREMIUM_REQUIRED: "Это доступно в Premium",
  DAILY_LIMIT_REACHED: "Дневной лимит бесплатного тарифа исчерпан. Продолжите завтра или оформите Premium",
  PROMO_INVALID: "Такого промокода нет",
  PROMO_EXPIRED: "Срок действия промокода истёк",
  PROMO_USED_UP: "Промокод больше недоступен",
  PROMO_ALREADY_USED: "Вы уже использовали этот промокод",
  PROMO_WRONG_KIND: "Этот промокод применяется по-другому",
  PAYMENT_NOT_FOUND: "Платёж не найден",
  PAYMENT_FINISHED: "Платёж уже завершён",
  PROMO_CODE_TAKEN: "Такой промокод уже есть",
  INVALID_PROMO_CODE: "Код: латиница, цифры, - и _, от 3 до 40 символов",
};

export function errorMessage(code: string): string {
  return ERROR_MESSAGES[code] ?? "Что-то пошло не так. Попробуйте ещё раз";
}

export function formatLockedUntil(iso: unknown): string | null {
  if (typeof iso !== "string") return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}
