import crypto from 'node:crypto';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Submission from '../models/Submission.js';
import WebDevelopmentProgress from '../models/WebDevelopmentProgress.js';
import { tierOf } from '../services/learningAccess.js';
import { skillSummary } from '../services/skills.js';

const newSlug = () => crypto.randomBytes(9).toString('base64url');

// A student turns their shareable page on or off. Turning it on makes a fresh, unguessable link;
// turning it off kills the link, and turning it on again makes a new one.
export async function setSharing(req, res) {
  if (req.user.isDemo || req.user.platformRole) return res.status(403).json({ message: 'Sharing is for student accounts.' });
  if (typeof req.body.enabled !== 'boolean') return res.status(400).json({ message: 'enabled must be true or false' });
  if (!req.body.enabled) {
    await User.updateOne({ _id: req.user._id }, { $unset: { shareSlug: 1 } });
    return res.json({ shareSlug: null });
  }
  if (req.user.shareSlug) return res.json({ shareSlug: req.user.shareSlug });
  const shareSlug = newSlug();
  await User.updateOne({ _id: req.user._id }, { $set: { shareSlug } });
  res.json({ shareSlug });
}

// Anyone with the link can open this, signed in or not. It shows learning progress, never email or submissions.
export async function sharedProfile(req, res) {
  const slug = String(req.params.slug || '');
  if (!/^[A-Za-z0-9_-]{8,32}$/.test(slug)) return res.status(404).json({ message: 'This profile is not shared.' });
  const user = await User.findOne({ shareSlug: slug, platformRole: null, isDemo: { $ne: true }, disabled: { $ne: true } })
    .select('name avatarUrl level points createdAt unlockedLanguages proLanguages')
    .lean();
  if (!user) return res.status(404).json({ message: 'This profile is not shared.' });

  const now = new Date();
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 371));
  const day = (field) => ({ $dateToString: { format: '%Y-%m-%d', date: field, timezone: 'UTC' } });
  const points = user.points ?? 0;
  const [skills, submissionDays, htmlDays, htmlDone, ahead, overall] = await Promise.all([
    skillSummary(user._id),
    Submission.aggregate([{ $match: { user: user._id, createdAt: { $gte: since } } }, { $group: { _id: day('$createdAt') } }]),
    WebDevelopmentProgress.aggregate([
      { $match: { user: user._id, completed: true } },
      { $addFields: { doneAt: { $ifNull: ['$completedAt', '$updatedAt'] } } },
      { $match: { doneAt: { $gte: since } } },
      { $group: { _id: day('$doneAt') } },
    ]),
    WebDevelopmentProgress.countDocuments({ user: user._id, completed: true }),
    User.countDocuments({ platformRole: null, isDemo: { $ne: true }, $or: [{ points: { $gt: points } }, { points, createdAt: { $lt: user.createdAt } }] }),
    User.countDocuments({ platformRole: null, isDemo: { $ne: true } }),
  ]);
  const activeDays = [...new Set([...submissionDays, ...htmlDays].map((r) => r._id))].sort();
  const learning = skills.filter((s) => s.solved > 0);

  res.set('Cache-Control', 'public, max-age=60');
  res.json({
    asOf: now.toISOString().slice(0, 10),
    activity: activeDays.map((date) => ({ date, count: 1 })),
    profile: {
      name: user.name,
      avatarUrl: user.avatarUrl ?? null,
      level: user.level ?? 1,
      points,
      rank: ahead + 1,
      overall,
      tier: tierOf(user),
      joinedAt: user.createdAt,
      htmlLessons: htmlDone,
      solved: learning.reduce((n, s) => n + s.solved, 0),
      languages: learning,
    },
  });
}
