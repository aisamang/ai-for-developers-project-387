// Зеркало серверных настроек `calendar.*` (backend application.properties): пояс Владельца и длина
// окна записи. Решение тикета #3: слоты группируются по дням в поясе Владельца, окно — 14 дней.
export const OWNER_TIME_ZONE = 'Europe/Moscow'
export const OWNER_ZONE_LABEL = 'по московскому времени'
export const WINDOW_DAYS = 14

const dayKeyFormat = new Intl.DateTimeFormat('en-CA', { timeZone: OWNER_TIME_ZONE })

/** Календарный день момента в поясе Владельца, `YYYY-MM-DD`. */
export function ownerDayKey(date: Date): string {
  return dayKeyFormat.format(date)
}

/** Подряд идущие дни от `first` до `last` включительно (чистая календарная арифметика). */
export function daysBetween(first: string, last: string): string[] {
  const days: string[] = []
  const end = Date.parse(`${last}T00:00:00Z`)
  for (let t = Date.parse(`${first}T00:00:00Z`); t <= end; t += 24 * 60 * 60 * 1000) {
    days.push(new Date(t).toISOString().slice(0, 10))
  }
  return days
}

/** Подписи дня `YYYY-MM-DD` как календарной даты в поясе Владельца. */
export function dayLabel(key: string): { date: string; weekday: string } {
  const noon = new Date(`${key}T12:00:00Z`) // полдень UTC: в поясе Владельца тот же календарный день
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('ru-RU', { timeZone: OWNER_TIME_ZONE, ...options }).format(noon)
  return { date: format({ day: 'numeric', month: 'short' }), weekday: format({ weekday: 'short' }) }
}
