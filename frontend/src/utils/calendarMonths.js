const DAY = 86400000
const dateKey = (date) => date.toISOString().slice(0, 10)
const utc = (key) => new Date(`${key}T00:00:00.000Z`)

/**
 * The days shown, month by month: `{ label, cells }`, where `cells` starts with blanks so each day lands on its
 * weekday row (Sunday first). A calendar `year`, or the last 365 days up to `asOf`.
 */
export function monthsOf(asOf, year) {
  const today = utc(asOf)
  const start = year ? new Date(Date.UTC(year, 0, 1)) : new Date(today.getTime() - 364 * DAY)
  const end = year ? new Date(Date.UTC(year, 11, 31)) : today
  const months = []
  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1))
  while (cursor <= end) {
    const first = new Date(Math.max(cursor.getTime(), start.getTime()))
    const last = new Date(Math.min(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 0), end.getTime()))
    const cells = Array.from({ length: first.getUTCDay() }, () => null)
    for (let t = first.getTime(); t <= last.getTime(); t += DAY) {
      const date = new Date(t)
      cells.push({ date, key: dateKey(date), future: date > today })
    }
    months.push({ label: new Intl.DateTimeFormat(undefined, { month: 'short', timeZone: 'UTC' }).format(first), cells, days: cells.length - first.getUTCDay() })
    cursor.setUTCMonth(cursor.getUTCMonth() + 1)
  }
  // A sliver of a month at the start of "the last year" is too narrow for its label.
  if (!year && months.length > 12 && months[0].days < 10) months[0].label = ''
  return { months, startKey: dateKey(start), endKey: dateKey(end) }
}
