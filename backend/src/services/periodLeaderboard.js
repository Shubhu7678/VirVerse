import ActivityLog from '../models/ActivityLog.js';
import Task from '../models/Task.js';
import User from '../models/User.js';
import { tierOf } from './learningAccess.js';
import { HTML_TASK_POINTS, POINTS_BY_DIFFICULTY } from './gamification.js';

export const PERIODS = ['week', 'month'];

// Weeks start on Monday and months on the 1st, both in UTC, so everyone's board resets at the same moment.
export function periodWindow(period, now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), period === 'week' ? now.getUTCDate() - ((now.getUTCDay() + 6) % 7) : 1));
  const resetsAt = period === 'week'
    ? new Date(start.getTime() + 7 * 86400000)
    : new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  return { start, resetsAt };
}

// Points are only stored as a running total, so a period's points are rebuilt from the "question completed"
// log: each entry is one first-time solve, worth what that question pays.
export async function pointsSince(start) {
  const logs = await ActivityLog.find({ type: { $in: ['question.completed', 'contest.completed'] }, createdAt: { $gte: start }, target: { $ne: null } })
    .select('type target meta').lean();
  const slugs = [...new Set(logs.filter((l) => l.type !== 'contest.completed' && l.meta?.language !== 'html').map((l) => l.meta?.task))];
  const tasks = slugs.length ? await Task.find({ slug: { $in: slugs } }).select('slug difficulty').lean() : [];
  const worth = new Map(tasks.map((t) => [t.slug, POINTS_BY_DIFFICULTY[t.difficulty] ?? 0]));

  const totals = new Map();
  for (const log of logs) {
    // A finished daily contest adds the bonus it gave (one tenth of its score).
    const points = log.type === 'contest.completed' ? Number(log.meta?.bonus) || 0
      : log.meta?.language === 'html' ? HTML_TASK_POINTS : worth.get(log.meta?.task) ?? 0;
    totals.set(String(log.target), (totals.get(String(log.target)) ?? 0) + points);
  }
  return totals;
}

/** Everyone who earned points in the period, best first (ties go to whoever joined earlier). */
export async function rankPeriod(start, rankable) {
  const totals = await pointsSince(start);
  const ids = [...totals.keys()];
  const users = ids.length ? await User.find({ ...rankable, _id: { $in: ids } }).select('name level createdAt avatarUrl proLanguages unlockedLanguages').lean() : [];
  return users
    .map((u) => ({ _id: u._id, name: u.name, level: u.level ?? 1, avatarUrl: u.avatarUrl ?? null, tier: tierOf(u), createdAt: u.createdAt, points: totals.get(String(u._id)) }))
    .filter((u) => u.points > 0)
    .sort((a, b) => b.points - a.points || a.createdAt - b.createdAt);
}
