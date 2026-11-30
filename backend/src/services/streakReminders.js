import crypto from 'node:crypto';
import User from '../models/User.js';
import Submission from '../models/Submission.js';
import EmailLog from '../models/EmailLog.js';
import WebDevelopmentProgress from '../models/WebDevelopmentProgress.js';
import { sendMail } from './mailer.js';
import { dayKey } from './analytics.js';

const DAY_MS = 86400000;
export const MIN_STREAK = 2; // a streak of one day is not worth an email yet
const LOOKBACK_DAYS = 120;
const MAX_PER_RUN = 50; // keeps one run inside a serverless time limit and the daily mail allowance
const CONCURRENCY = 5;
const RESEND_GAP_MS = 20 * 60 * 60 * 1000;
const ACTIVE_NOW_MS = 90 * 60 * 1000; // someone on the site right now may be about to solve something
const RESERVE = 60; // mails kept free for sign-up codes and password resets

// ---------- pure helpers ----------

/** Days in a row that ended yesterday, from a Set of "YYYY-MM-DD" keys. Today is not counted: it is still empty. */
export function streakEndingYesterday(days, today) {
  let streak = 0;
  let cursor = Date.parse(`${today}T00:00:00.000Z`) - DAY_MS;
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor -= DAY_MS;
  }
  return streak;
}

const secret = () => process.env.JWT_SECRET || '';
/** A signature for the unsubscribe link, so nobody can unsubscribe someone else by guessing an id. */
export const unsubscribeToken = (userId) => crypto.createHmac('sha256', secret()).update(`unsubscribe:${userId}`).digest('base64url').slice(0, 32);
export function validUnsubscribe(userId, token) {
  const expected = Buffer.from(unsubscribeToken(userId));
  const given = Buffer.from(String(token || ''));
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

export function reminderEmail({ name, streak, clientUrl, userId }) {
  const first = String(name || 'there').split(' ')[0];
  const link = `${clientUrl}/dashboard`;
  const stop = `${clientUrl}/api/reminders/unsubscribe?u=${userId}&t=${unsubscribeToken(userId)}`;
  return {
    subject: `🔥 Your ${streak}-day streak ends tonight`,
    text: `Hi ${first},\n\nYou have solved something ${streak} days in a row. Nice!\n\nSolve just one question today to keep your ${streak}-day streak alive:\n\n${link}\n\nIt takes a few minutes, and your streak grows to ${streak + 1} days.\n\n— VirVerse\n\nNot useful? Stop streak reminders: ${stop}\n`,
  };
}

// ---------- the run ----------

// `ids` null means everyone.
async function daysByUser(ids, since) {
  const who = ids ? { user: { $in: ids } } : {};
  const day = (field) => ({ $dateToString: { format: '%Y-%m-%d', date: field, timezone: 'UTC' } });
  const [subs, html] = await Promise.all([
    Submission.aggregate([{ $match: { ...who, createdAt: { $gte: since } } }, { $group: { _id: { user: '$user', day: day('$createdAt') } } }]),
    WebDevelopmentProgress.aggregate([
      { $match: { ...who, completed: true } },
      { $addFields: { doneAt: { $ifNull: ['$completedAt', '$updatedAt'] } } },
      { $match: { doneAt: { $gte: since } } },
      { $group: { _id: { user: '$user', day: day('$doneAt') } } },
    ]),
  ]);
  const map = new Map();
  for (const { _id } of [...subs, ...html]) {
    const key = String(_id.user);
    if (!map.has(key)) map.set(key, new Set());
    map.get(key).add(_id.day);
  }
  return map;
}

/**
 * Finds students whose streak ends tonight: active yesterday, not yet today. Returns [{ user, streak }], longest first.
 */
export async function findAtRisk(now = new Date()) {
  const today = dayKey(now);
  const yesterday = dayKey(now.getTime() - DAY_MS);
  const recent = await daysByUser(null, new Date(`${yesterday}T00:00:00.000Z`));
  const ids = [];
  for (const [id, days] of recent) if (days.has(yesterday) && !days.has(today)) ids.push(id);
  if (!ids.length) return [];

  const users = await User.find({
    _id: { $in: ids },
    platformRole: null,
    isDemo: { $ne: true },
    disabled: { $ne: true },
    streakReminders: { $ne: false },
    $or: [{ lastStreakReminderAt: null }, { lastStreakReminderAt: { $lt: new Date(now.getTime() - RESEND_GAP_MS) } }],
  }).select('name email lastActiveAt').lean();
  if (!users.length) return [];

  const all = await daysByUser(users.map((u) => u._id), new Date(now.getTime() - LOOKBACK_DAYS * DAY_MS));
  return users
    .filter((u) => !u.lastActiveAt || now - u.lastActiveAt > ACTIVE_NOW_MS)
    .map((user) => ({ user, streak: streakEndingYesterday(all.get(String(user._id)) ?? new Set(), today) }))
    .filter((row) => row.streak >= MIN_STREAK)
    .sort((a, b) => b.streak - a.streak);
}

/** How many more emails today's allowance can take, after keeping some free for sign-up codes and resets. */
async function allowance(now) {
  const limit = Number(process.env.EMAIL_DAILY_LIMIT) || 500;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const sent = await EmailLog.countDocuments({ createdAt: { $gte: start }, status: 'sent' });
  return Math.max(limit - sent - RESERVE, 0);
}

/**
 * Sends the reminders. `dry` only counts. `send` is injectable for tests.
 * Returns { atRisk, selected, sent, failed, skipped } so the cron log and an admin can see what happened.
 */
export async function runStreakReminders({ now = new Date(), dry = false, send = sendMail, clientUrl = process.env.CLIENT_URL || '' } = {}) {
  const atRisk = await findAtRisk(now);
  const room = await allowance(now);
  const chosen = atRisk.slice(0, Math.min(MAX_PER_RUN, room));
  const result = { atRisk: atRisk.length, selected: chosen.length, sent: 0, failed: 0, skipped: atRisk.length - chosen.length, dry };
  if (dry) return result;

  for (let i = 0; i < chosen.length; i += CONCURRENCY) {
    await Promise.all(chosen.slice(i, i + CONCURRENCY).map(async ({ user, streak }) => {
      const mail = reminderEmail({ name: user.name, streak, clientUrl, userId: user._id });
      const { sent } = await send({ to: user.email, subject: mail.subject, text: mail.text, type: 'streak-reminder' });
      if (sent) {
        result.sent += 1;
        await User.updateOne({ _id: user._id }, { $set: { lastStreakReminderAt: now } });
      } else {
        result.failed += 1;
      }
    }));
  }
  return result;
}
