import Task from '../models/Task.js';
import { PRO_QUESTION_LIMIT, hasLanguageLearningAccess, hasProPlan } from './learningAccess.js';

// The curriculum rarely changes, so each language's cut-off is remembered for a few minutes.
const TTL_MS = 10 * 60 * 1000;
const cache = new Map();

/** The `order` of the 50th question of a language: everything up to it belongs to Pro. */
async function cutoffOf(language) {
  const hit = cache.get(language);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const filter = language === 'c' ? { $or: [{ language: 'c' }, { language: { $exists: false } }] } : { language };
  const last = await Task.find(filter).sort({ order: 1 }).skip(PRO_QUESTION_LIMIT - 1).limit(1).select('order').lean();
  // Fewer than 50 questions in the language: a Pro student can open all of them.
  const value = last[0]?.order ?? Number.MAX_SAFE_INTEGER;
  cache.set(language, { value, at: Date.now() });
  return value;
}

/** 0 when Pro adds nothing in this language, otherwise the cut-off to pass to canAccessTask. */
export async function proCutoff(user, language) {
  if (!hasProPlan(user, language) || hasLanguageLearningAccess(user, language)) return 0;
  return cutoffOf(language);
}
