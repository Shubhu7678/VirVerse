// The daily contest's clock and scoring. Pure functions, so they can be tested without a database.
//
// The contest runs 8 PM to 12 AM India time (IST, UTC+5:30, no daylight saving). Each learner starts whenever
// they like in that window and gets the questions back to back, one minute each. A correct answer is worth up to
// 100 points: answering faster gives more (half the points are for speed), and starting later lowers everything
// a little (from x1.00 at 8:00 PM down to x0.50 at the last start time).

export const IST_OFFSET_MS = 330 * 60 * 1000;
export const QUESTION_MS = 60 * 1000;
export const GRACE_MS = 2500; // network delay allowed on top of the minute
export const MAX_QUESTIONS = 15;
const OPEN_HOUR = 20; // 8 PM IST
const LAST_START_BEFORE_END_MS = 20 * 60 * 1000; // 15 one-minute questions plus the leaderboards in between
const MIN_FACTOR = 0.5;
const BASE_POINTS = 100;

/** The IST calendar date (YYYY-MM-DD) at `now`. */
export const istDate = (now = Date.now()) => new Date(new Date(now).getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);

/** The day before or after an IST date. */
export const shiftDate = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);

/** When the contest of an IST date opens, when the last learner may start, and when it closes (all UTC Dates). */
export function windowOf(date) {
  const midnightIst = Date.parse(`${date}T00:00:00Z`) - IST_OFFSET_MS;
  const startsAt = new Date(midnightIst + OPEN_HOUR * 3600000);
  const endsAt = new Date(midnightIst + 24 * 3600000);
  return { startsAt, endsAt, lastStartAt: new Date(endsAt.getTime() - LAST_START_BEFORE_END_MS) };
}

/** soon: before 8 PM; open: can start; late: too late to start, still running; closed: after midnight. */
export function phaseOf(window, now = Date.now()) {
  const t = new Date(now).getTime();
  if (t < window.startsAt.getTime()) return 'soon';
  if (t <= window.lastStartAt.getTime()) return 'open';
  if (t < window.endsAt.getTime()) return 'late';
  return 'closed';
}

/** The multiplier for starting at `startedAt`: 1 at opening time, falling evenly to 0.5 at the last start time. */
export function startFactor(window, startedAt) {
  const span = window.lastStartAt.getTime() - window.startsAt.getTime();
  const late = Math.min(Math.max(new Date(startedAt).getTime() - window.startsAt.getTime(), 0), span);
  return Math.round((1 - (1 - MIN_FACTOR) * (late / span)) * 1000) / 1000;
}

/** Points for one answer: 0 when wrong, else 50 to 100 by speed, times the start multiplier. */
export function pointsFor({ correct, ms, factor }) {
  if (!correct) return 0;
  const speed = 1 - 0.5 * (Math.min(Math.max(ms, 0), QUESTION_MS) / QUESTION_MS);
  return Math.round(BASE_POINTS * speed * factor);
}

/** What a contest score adds to the main points: one tenth, rounded. */
export const bonusFor = (points) => Math.round(Math.max(points, 0) / 10);

/** Leaderboard order: most points, then least time spent answering, then whoever started first. */
export function rankEntries(entries) {
  return [...entries].sort((a, b) => b.points - a.points
    || a.totalMs - b.totalMs
    || new Date(a.startedAt) - new Date(b.startedAt));
}

/** Checks an admin's questions. Returns an error message, or null when they are fine. */
export function validateQuestions(questions) {
  if (!Array.isArray(questions) || questions.length < 1) return 'Add at least one question.';
  if (questions.length > MAX_QUESTIONS) return `A day has at most ${MAX_QUESTIONS} questions.`;
  for (const [i, q] of questions.entries()) {
    const n = i + 1;
    if (typeof q?.text !== 'string' || !q.text.trim()) return `Question ${n} needs its text.`;
    if (q.text.length > 500) return `Question ${n} is too long (500 characters at most).`;
    if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 4) return `Question ${n} needs 2 to 4 options.`;
    if (q.options.some((o) => typeof o !== 'string' || !o.trim() || o.length > 200)) return `Question ${n} has an empty or too long option.`;
    // Case matters: "HELLO" and "hello" are different answers in a programming question.
    if (new Set(q.options.map((o) => o.trim())).size !== q.options.length) return `Question ${n} has the same option twice.`;
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) return `Pick the correct option for question ${n}.`;
    if (q.explain !== undefined && (typeof q.explain !== 'string' || q.explain.length > 500)) return `The explanation of question ${n} is too long.`;
  }
  return null;
}

export const cleanQuestions = (questions) => questions.map((q) => ({
  text: q.text.trim(),
  options: q.options.map((o) => o.trim()),
  answer: q.answer,
  explain: (q.explain ?? '').trim(),
}));
