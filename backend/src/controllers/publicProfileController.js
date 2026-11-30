import mongoose from 'mongoose';
import User from '../models/User.js';
import Submission from '../models/Submission.js';
import WebDevelopmentProgress from '../models/WebDevelopmentProgress.js';
import { tierOf } from '../services/learningAccess.js';

const ONLINE_MS = 5 * 60 * 1000;

// What any signed-in student may see about another learner: name, photo, level, points, rank and membership.
// Activity is shown as active or not per day (never how many questions), and as the languages they practise.
// No email, no question counts, no submissions.
export async function publicProfile(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Profile not found' });
  const user = await User.findOne({ _id: req.params.id, platformRole: null, isDemo: { $ne: true }, disabled: { $ne: true } })
    .select('name avatarUrl level points createdAt lastActiveAt unlockedLanguages proLanguages')
    .lean();
  if (!user) return res.status(404).json({ message: 'Profile not found' });

  const points = user.points ?? 0;
  const [ahead, overall] = await Promise.all([
    User.countDocuments({
      platformRole: null,
      isDemo: { $ne: true },
      $or: [{ points: { $gt: points } }, { points, createdAt: { $lt: user.createdAt } }],
    }),
    User.countDocuments({ platformRole: null, isDemo: { $ne: true } }),
  ]);

  // Which days they were active in the last year, and which languages they have tried.
  const now = new Date();
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 371));
  const day = (field) => ({ $dateToString: { format: '%Y-%m-%d', date: field, timezone: 'UTC' } });
  const [submissionDays, htmlDays, languageRows, htmlTried] = await Promise.all([
    Submission.aggregate([{ $match: { user: user._id, createdAt: { $gte: since } } }, { $group: { _id: day('$createdAt') } }]),
    WebDevelopmentProgress.aggregate([
      { $match: { user: user._id, completed: true } },
      { $addFields: { doneAt: { $ifNull: ['$completedAt', '$updatedAt'] } } },
      { $match: { doneAt: { $gte: since } } },
      { $group: { _id: day('$doneAt') } },
    ]),
    Submission.aggregate([
      { $match: { user: user._id } },
      { $group: { _id: '$task' } },
      { $lookup: { from: 'tasks', localField: '_id', foreignField: '_id', as: 'task' } },
      { $unwind: '$task' },
      { $group: { _id: { $ifNull: ['$task.language', 'c'] } } },
    ]),
    WebDevelopmentProgress.exists({ user: user._id }),
  ]);
  const activeDays = [...new Set([...submissionDays, ...htmlDays].map((r) => r._id))].sort();
  const languages = [...languageRows.map((r) => r._id).sort(), ...(htmlTried ? ['html'] : [])];

  res.json({
    asOf: now.toISOString().slice(0, 10),
    activity: activeDays.map((date) => ({ date, count: 1 })),
    profile: {
      languages,
      id: user._id,
      name: user.name,
      avatarUrl: user.avatarUrl ?? null,
      level: user.level ?? 1,
      points,
      rank: ahead + 1,
      overall,
      tier: tierOf(user),
      joinedAt: user.createdAt,
      lastActiveAt: user.lastActiveAt ?? null,
      online: Boolean(user.lastActiveAt && Date.now() - user.lastActiveAt.getTime() < ONLINE_MS),
    },
  });
}
