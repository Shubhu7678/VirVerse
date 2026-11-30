// Pure helpers for the admin analytics view. Days are UTC calendar days, written "YYYY-MM-DD".
const DAY = 86400000;

export const RANGES = [7, 30, 90];
export const dayKey = (date) => new Date(date).toISOString().slice(0, 10);

/** The last `days` day keys, oldest first, ending today. */
export function lastDays(days, now = new Date()) {
  const today = Date.parse(`${dayKey(now)}T00:00:00.000Z`);
  return Array.from({ length: days }, (_, i) => dayKey(today - (days - 1 - i) * DAY));
}

/** One point per day, with 0 for days that had no rows. `rows` is [{ date, count }]. */
export function fillDays(keys, rows) {
  const counts = new Map(rows.map((r) => [r.date, r.count]));
  return keys.map((date) => ({ date, count: counts.get(date) ?? 0 }));
}

/** Distinct people per day from [{ day, user }] pairs (the same person twice in a day counts once). */
export function activePerDay(keys, pairs) {
  const seen = new Map(keys.map((k) => [k, new Set()]));
  for (const { day, user } of pairs) seen.get(day)?.add(String(user));
  return keys.map((date) => ({ date, count: seen.get(date).size }));
}

/**
 * Where new students stop. `cohort` is how many signed up; `people` has one entry per student who did
 * anything: { attempted, solved (distinct questions), days (distinct active days) }.
 */
export function buildFunnel(cohort, people) {
  const steps = [
    { id: 'signed-up', label: 'Signed up', count: cohort },
    { id: 'attempted', label: 'Tried a question', count: people.filter((p) => p.attempted > 0).length },
    { id: 'solved-one', label: 'Solved their first question', count: people.filter((p) => p.solved >= 1).length },
    { id: 'solved-five', label: 'Solved 5 questions', count: people.filter((p) => p.solved >= 5).length },
    { id: 'came-back', label: 'Came back on another day', count: people.filter((p) => p.days >= 2).length },
  ];
  return steps.map((step, i) => ({
    ...step,
    // Share of everyone who signed up, and of the step before (how many were lost right here).
    percent: cohort ? Math.round((step.count / cohort) * 100) : 0,
    lost: i === 0 ? 0 : Math.max(steps[i - 1].count - step.count, 0),
  }));
}
