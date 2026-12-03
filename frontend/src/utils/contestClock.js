// Client copies of the contest's timing rules (the server's contestRules.js is the one that counts).

export const IST_OFFSET_MS = 330 * 60 * 1000

/** True between 8 PM and 12 AM India time. */
export function contestLive(now = Date.now()) {
  const ist = new Date(now + IST_OFFSET_MS)
  return ist.getUTCHours() >= 20
}

/** The start multiplier if you start at `now`: 1 at opening, down to 0.5 at the last start time. */
export function factorAt(startsAt, lastStartAt, now) {
  const start = new Date(startsAt).getTime()
  const span = new Date(lastStartAt).getTime() - start
  const late = Math.min(Math.max(now - start, 0), span)
  return Math.round((1 - 0.5 * (late / span)) * 100) / 100
}

/** What a correct answer is worth after `ms` on screen. */
export const worth = (ms, factor) => Math.round(100 * (1 - 0.5 * (Math.min(Math.max(ms, 0), 60000) / 60000)) * factor)

/** "2 h 05 m", "4 m 09 s", "12 s". */
export function countdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h) return `${h} h ${String(m).padStart(2, '0')} m`
  if (m) return `${m} m ${String(sec).padStart(2, '0')} s`
  return `${sec} s`
}

/** A time shown in India time, e.g. "8:00 PM". */
export const istTime = (value) => new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(value))

/** The most a run started at `now` can score: every answer right at once, times the start multiplier. */
export const bestScore = (count, factor) => Math.round(count * 100 * factor)

/** How many points of the best score waiting `ms` longer costs (the multiplier falls evenly to the last start). */
export function costOfWaiting(count, startsAt, lastStartAt, ms) {
  const span = new Date(lastStartAt).getTime() - new Date(startsAt).getTime()
  return Math.round(count * 100 * 0.5 * (ms / span))
}

/** How far through the start window `now` is, 0 at opening to 1 at the last start. */
export function windowProgress(startsAt, lastStartAt, now) {
  const start = new Date(startsAt).getTime()
  const span = new Date(lastStartAt).getTime() - start
  return Math.min(Math.max((now - start) / span, 0), 1)
}

/** A contest's date as "Wed, 3 Dec" (the date is already India's). */
export const contestDay = (date, opts = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Intl.DateTimeFormat('en-IN', { ...opts, timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))
