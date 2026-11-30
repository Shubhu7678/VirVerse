import Task from '../models/Task.js';
import Submission from '../models/Submission.js';
import { CATEGORIES } from '../config/categories.js';
import { JAVASCRIPT_CATEGORIES } from '../config/javascriptCategories.js';
import { PYTHON_CATEGORIES } from '../config/pythonCategories.js';
import { LANGUAGES } from './learningAccess.js';

const CATEGORY_LISTS = { c: CATEGORIES, javascript: JAVASCRIPT_CATEGORIES, python: PYTHON_CATEGORIES };

/** How well someone knows a language, from the share of its questions they have solved. */
export function skillLevel(percent) {
  if (percent >= 70) return { id: 'expert', label: 'Expert', emoji: '🏆' };
  if (percent >= 35) return { id: 'advanced', label: 'Advanced', emoji: '⚡' };
  if (percent >= 10) return { id: 'intermediate', label: 'Intermediate', emoji: '💻' };
  return { id: 'beginner', label: 'Beginner', emoji: '🌱' };
}

/**
 * Turns raw counts into a per-language summary.
 * `totals`: [{ _id: { language, category }, total }]   `solved`: [{ _id: { language, category, difficulty }, solved }]
 */
export function buildSkills(totals, solved) {
  return LANGUAGES.map((language) => {
    const names = new Map(CATEGORY_LISTS[language].map((c) => [c.slug, c]));
    const solvedIn = (category) => solved.filter((r) => r._id.language === language && r._id.category === category).reduce((n, r) => n + r.solved, 0);
    const topics = totals
      .filter((t) => t._id.language === language)
      .map((t) => {
        const done = Math.min(solvedIn(t._id.category), t.total);
        return { category: t._id.category, name: names.get(t._id.category)?.name ?? t._id.category, order: names.get(t._id.category)?.order ?? 99, total: t.total, solved: done, percent: t.total ? Math.round((done / t.total) * 100) : 0 };
      })
      .sort((a, b) => a.order - b.order)
      .map(({ order, ...topic }) => topic);
    const total = topics.reduce((n, t) => n + t.total, 0);
    const done = topics.reduce((n, t) => n + t.solved, 0);
    const byDifficulty = { Easy: 0, Medium: 0, Hard: 0 };
    for (const r of solved) if (r._id.language === language && r._id.difficulty in byDifficulty) byDifficulty[r._id.difficulty] += r.solved;
    const percent = total ? Math.round((done / total) * 100) : 0;
    return {
      language,
      total,
      solved: done,
      percent,
      byDifficulty,
      topicsTotal: topics.length,
      topicsDone: topics.filter((t) => t.total > 0 && t.solved >= t.total).length,
      topics,
      skill: skillLevel(percent),
    };
  });
}

/** A student's skills in every language, from the database. */
export async function skillSummary(userId) {
  const lang = { $ifNull: ['$language', 'c'] };
  const [totals, solved] = await Promise.all([
    Task.aggregate([{ $group: { _id: { language: lang, category: '$category' }, total: { $sum: 1 } } }]),
    Submission.aggregate([
      { $match: { user: userId, status: 'Accepted' } },
      { $group: { _id: '$task' } },
      { $lookup: { from: 'tasks', localField: '_id', foreignField: '_id', as: 'task' } },
      { $unwind: '$task' },
      { $group: { _id: { language: { $ifNull: ['$task.language', 'c'] }, category: '$task.category', difficulty: '$task.difficulty' }, solved: { $sum: 1 } } },
    ]),
  ]);
  return buildSkills(totals, solved);
}
