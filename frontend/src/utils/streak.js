const DAY = 86400000
const toMs = (key) => Date.parse(`${key}T00:00:00.000Z`)

/**
 * Streak figures from the activity endpoint (`asOf` and `[{ date, count }]`, UTC days).
 * The current streak stays alive until the end of today: if today is still empty it counts back from yesterday.
 */
export function getStreak(asOf, activity) {
  const counts = new Map(activity.map(({ date, count }) => [date, count]))
  const today = toMs(asOf)
  const active = (ms) => (counts.get(new Date(ms).toISOString().slice(0, 10)) ?? 0) > 0

  const doneToday = counts.get(asOf) ?? 0
  let cursor = active(today) ? today : today - DAY
  let current = 0
  while (active(cursor)) {
    current += 1
    cursor -= DAY
  }

  let longest = 0
  let run = 0
  let previous = null
  for (const date of [...counts.keys()].filter((key) => counts.get(key) > 0).sort()) {
    const ms = toMs(date)
    run = previous !== null && ms - previous === DAY ? run + 1 : 1
    longest = Math.max(longest, run)
    previous = ms
  }

  return { current, longest, doneToday, atRisk: current > 0 && doneToday === 0 }
}

const GOAL_KEY = 'virverse.dailyGoal'
export const GOAL_OPTIONS = [1, 3, 5]

export function readGoal() {
  try {
    const value = Number(localStorage.getItem(GOAL_KEY))
    return GOAL_OPTIONS.includes(value) ? value : 1
  } catch {
    return 1
  }
}

export function saveGoal(value) {
  try { localStorage.setItem(GOAL_KEY, String(value)) } catch { /* storage unavailable: the goal just resets */ }
}
