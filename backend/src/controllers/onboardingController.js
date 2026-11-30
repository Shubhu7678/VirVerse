import User from '../models/User.js';
import Task from '../models/Task.js';
import { LANGUAGES } from '../services/learningAccess.js';

export const GOALS = [1, 3, 5];
const START = [...LANGUAGES, 'html'];

// The easiest question of a language: the first one of the first topic. Everyone can open it.
async function firstQuestion(language) {
  const filter = language === 'c' ? { $or: [{ language: 'c' }, { language: { $exists: false } }] } : { language };
  const task = await Task.findOne(filter).sort({ order: 1 }).select('slug title language').lean();
  return task ? { language, slug: task.slug, title: task.title } : null;
}

// Saves the first-run choices and says where to send the student. Either choice can be null (they skipped it).
export async function completeOnboarding(req, res) {
  if (req.user.isDemo || req.user.platformRole) return res.status(403).json({ message: 'Onboarding is for student accounts.' });
  const { language = null, dailyGoal = null } = req.body ?? {};
  if (language !== null && !START.includes(language)) return res.status(400).json({ message: `language must be one of: ${START.join(', ')}` });
  if (dailyGoal !== null && !GOALS.includes(dailyGoal)) return res.status(400).json({ message: `dailyGoal must be one of: ${GOALS.join(', ')}` });

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: { onboarding: { done: true, language, dailyGoal, completedAt: new Date() } } },
    { new: true },
  );
  const start = language && language !== 'html' ? await firstQuestion(language) : null;
  res.json({ user: user.toSafeObject(), start, language });
}
