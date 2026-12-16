/** Календарная дата YYYY-MM-DD в заданном часовом поясе. */
export function dayIn(tz: string, at: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(at);
}

/** Сдвиг даты YYYY-MM-DD на n дней. */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
