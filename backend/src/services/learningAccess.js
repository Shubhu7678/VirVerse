// Access rules, in one place:
//  - Admin (platformRole === 'super_admin') can open everything.
//  - Everyone else can open the first 10 questions of the first topic in each language.
//  - An admin can give a student Pro in a language (proLanguages): the first 50 questions of that language.
//  - A Pro Plus student (an admin unlocked a language) can open that whole language.
//  - Demo sessions are limited to the free questions of one language each.
export const LANGUAGES = ['c', 'javascript', 'python'];
export const FREE_QUESTION_LIMIT = 10;
export const PRO_QUESTION_LIMIT = 50;
// Quiz Zone (quiz) questions: free students get the first section, Pro gets the first five, Pro Plus gets them all.
export const PRACTICE_FREE_LIMIT = 20;
export const PRACTICE_PRO_LIMIT = 100;
export const LEVELS = ['free', 'pro', 'full'];

export const FIRST_CATEGORY = { c: 'basics', javascript: 'js-basics', python: 'python-basics' };

export const isAdmin = (user) => user?.platformRole === 'super_admin';

export function hasLanguageLearningAccess(user, language) {
  if (user.isDemo) return false;
  if (isAdmin(user)) return true;
  return Boolean(user.unlockedLanguages?.includes(language));
}

export const hasProPlan = (user, language) => !user.isDemo && Boolean(user.proLanguages?.includes(language));

/** The best access the student has in any language: 'plus' (a language fully unlocked), 'pro' (first 50) or 'free'. Shown as a badge. */
export const tierOf = (user) => ((user.unlockedLanguages?.length ?? 0) > 0 ? 'plus' : (user.proLanguages?.length ?? 0) > 0 ? 'pro' : 'free');

/** One language's level for a student: 'full', 'pro' or 'free'. */
export const levelOf = (user, language) => (user.unlockedLanguages?.includes(language) ? 'full' : user.proLanguages?.includes(language) ? 'pro' : 'free');

/** The same rule as `tierOf`, for use inside a MongoDB $project. */
export const TIER_EXPRESSION = {
  $cond: [
    { $gt: [{ $size: { $ifNull: ['$unlockedLanguages', []] } }, 0] },
    'plus',
    { $cond: [{ $gt: [{ $size: { $ifNull: ['$proLanguages', []] } }, 0] }, 'pro', 'free'] },
  ],
};

/** How many lessons a student can open in a language. */
export function lessonLimit(user, language) {
  if (hasLanguageLearningAccess(user, language)) return Infinity;
  return hasProPlan(user, language) ? PRO_QUESTION_LIMIT : FREE_QUESTION_LIMIT;
}

export function isFreeTask(task) {
  const language = task.language ?? 'c';
  return task.category === FIRST_CATEGORY[language]
    && task.questionOrder >= 1
    && task.questionOrder <= FREE_QUESTION_LIMIT;
}

// `proCutoff` is the `order` of the 50th question of the task's language (see services/proCutoff.js), or 0.
export function canAccessTask(user, task, proCutoff = 0) {
  if (isFreeTask(task)) return true;
  if (hasLanguageLearningAccess(user, task.language ?? 'c')) return true;
  return proCutoff > 0 && task.order <= proCutoff;
}

/** How many Quiz Zone questions (counted in course order) a student can open in a language. */
export function practiceLimit(user, language) {
  if (hasLanguageLearningAccess(user, language)) return Infinity;
  return hasProPlan(user, language) ? PRACTICE_PRO_LIMIT : PRACTICE_FREE_LIMIT;
}
