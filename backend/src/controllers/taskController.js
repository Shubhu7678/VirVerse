import Task from '../models/Task.js';
import Submission from '../models/Submission.js';
import { CATEGORIES } from '../config/categories.js';
import { JAVASCRIPT_CATEGORIES } from '../config/javascriptCategories.js';
import { PYTHON_CATEGORIES } from '../config/pythonCategories.js';
import { guideForQuestion } from '../data/guides/index.js';
import { canAccessTask, hasLanguageLearningAccess, FIRST_CATEGORY, FREE_QUESTION_LIMIT } from '../services/learningAccess.js';
import { proCutoff } from '../services/proCutoff.js';
import { recommend } from '../services/recommendations.js';
import { topicSocial } from '../services/topicSocial.js';
import { communitySolutions, toggleSolutionLike, SOLUTION_SORTS } from '../services/communitySolutions.js';

// Maps task id -> { status: 'completed' | 'attempted', lastAt } for the given user.
// A task counts as completed once it has at least one Accepted submission (counted once).
export async function getStatusMap(userId) {
  const rows = await Submission.aggregate([
    { $match: { user: userId } },
    {
      $group: {
        _id: '$task',
        solved: { $max: { $cond: [{ $eq: ['$status', 'Accepted'] }, 1, 0] } },
        lastAt: { $max: '$createdAt' },
      },
    },
  ]);
  return new Map(
    rows.map((r) => [String(r._id), { status: r.solved ? 'completed' : 'attempted', lastAt: r.lastAt }]),
  );
}

const progressState = (percent) => (percent === 0 ? 'not-started' : percent === 100 ? 'completed' : 'in-progress');

const LANGUAGES = ['c', 'javascript', 'python'];

// Builds a language's tasks, categories and stats for one user. `statusMap` can be shared across languages.
async function buildTaskList(user, language, statusMap) {
  const categoriesForLanguage = language === 'javascript'
    ? JAVASCRIPT_CATEGORIES
    : language === 'python' ? PYTHON_CATEGORIES : CATEGORIES;
  const expandedAccess = hasLanguageLearningAccess(user, language);
  // Without an unlock only the free questions are returned; the rest are not visible at all.
  const cutoff = await proCutoff(user, language);
  const freeFilter = { category: FIRST_CATEGORY[language], questionOrder: { $gte: 1, $lte: FREE_QUESTION_LIMIT } };
  const accessFilter = expandedAccess
    ? {}
    : cutoff ? { $or: [freeFilter, { order: { $lte: cutoff } }] } : freeFilter;
  const languageFilter = language === 'c'
    ? { $or: [{ language: 'c' }, { language: { $exists: false } }] }
    : { language };
  const taskFilter = cutoff && !expandedAccess ? { $and: [languageFilter, accessFilter] } : { ...languageFilter, ...accessFilter };
  const [tasks, categoryCounts] = await Promise.all([
    Task.find(taskFilter)
      .select('slug title category order difficulty questionOrder').sort({ order: 1 }).lean(),
    // Real size of every topic, so locked topics can say how much is inside without exposing questions.
    Task.aggregate([{ $match: languageFilter }, { $group: { _id: '$category', n: { $sum: 1 } } }]),
  ]);
  const questionCounts = new Map(categoryCounts.map((c) => [c._id, c.n]));

  const withStatus = tasks.map((t) => ({
    id: t._id,
    slug: t.slug,
    title: t.title,
    category: t.category,
    language,
    order: t.order,
    difficulty: t.difficulty,
    questionOrder: t.questionOrder,
    status: statusMap.get(String(t._id))?.status || 'todo',
    lastAttemptAt: statusMap.get(String(t._id))?.lastAt || null,
  }));

  const categories = categoriesForLanguage.map((c) => {
    const inCategory = withStatus.filter((t) => t.category === c.slug);
    const completed = inCategory.filter((t) => t.status === 'completed').length;
    const percent = inCategory.length ? Math.round((completed / inCategory.length) * 100) : 0;
    const count = (d) => inCategory.filter((t) => t.difficulty === d).length;
    return {
      ...c,
      total: inCategory.length,
      questionCount: questionCounts.get(c.slug) ?? 0,
      completed,
      percent,
      locked: !expandedAccess && c.slug !== categoriesForLanguage[0].slug && !(cutoff && inCategory.length > 0),
      progressState: progressState(percent),
      difficulty: { easy: count('Easy'), medium: count('Medium'), hard: count('Hard') },
      nextSlug: (inCategory.find((t) => t.status !== 'completed') || inCategory[0])?.slug || null,
    };
  });

  const completed = withStatus.filter((t) => t.status === 'completed').length;

  // Most recently attempted unfinished question; otherwise the first question not yet solved.
  const lastAttempted = withStatus
    .filter((t) => t.status === 'attempted')
    .sort((a, b) => new Date(b.lastAttemptAt) - new Date(a.lastAttemptAt))[0];
  const continueTask = lastAttempted || withStatus.find((t) => t.status === 'todo') || null;

  return { language, withStatus, categories, completed, continueTask };
}

const statsOf = (withStatus, completed) => ({
  total: withStatus.length,
  completed,
  pending: withStatus.length - completed,
  percent: withStatus.length ? Math.round((completed / withStatus.length) * 100) : 0,
});

const continueOf = ({ language, continueTask }) => continueTask && {
  slug: continueTask.slug,
  language,
  title: continueTask.title,
  category: continueTask.category,
  difficulty: continueTask.difficulty,
  attempted: continueTask.status === 'attempted',
};

// Progress for all languages in one round trip: counts only, no question lists or topic details.
export async function overview(req, res) {
  const statusMap = await getStatusMap(req.user._id);
  const [lists, levelRows, touched] = await Promise.all([
    Promise.all(LANGUAGES.map((l) => buildTaskList(req.user, l, statusMap))),
    // Every question per language and level, locked ones too (the profile's "solved of all" ring).
    Task.aggregate([{ $group: { _id: { language: { $ifNull: ['$language', 'c'] }, difficulty: '$difficulty' }, n: { $sum: 1 } } }]),
    Task.find({ _id: { $in: [...statusMap.keys()] } }).select('language difficulty').lean(),
  ]);
  const levels = levelsOf(levelRows, touched, statusMap);
  const out = {};
  for (const list of lists) {
    out[list.language] = {
      ...statsOf(list.withStatus, list.completed),
      topics: list.categories.length,
      unlockedTopics: list.categories.filter((c) => !c.locked).length,
      continueTask: continueOf(list),
      levels: levels[list.language],
    };
  }
  res.json(out);
}

const LEVELS = ['Easy', 'Medium', 'Hard'];

/**
 * Per language and level: how many questions there are, how many the learner solved and how many they tried
 * without solving yet. `levelRows` are { _id: { language, difficulty }, n }; `touched` are the tasks the learner
 * submitted to, with `statusMap` saying solved or attempted.
 */
export function levelsOf(levelRows, touched, statusMap) {
  const out = Object.fromEntries(LANGUAGES.map((l) => [l, Object.fromEntries(LEVELS.map((d) => [d, { solved: 0, attempting: 0, total: 0 }]))]));
  for (const { _id, n } of levelRows) {
    const cell = out[_id.language]?.[_id.difficulty];
    if (cell) cell.total += n;
  }
  for (const t of touched) {
    const cell = out[t.language ?? 'c']?.[t.difficulty];
    if (!cell) continue;
    if (statusMap.get(String(t._id))?.status === 'completed') cell.solved += 1;
    else cell.attempting += 1;
  }
  return out;
}

const DIFFICULTY_RANK = { Easy: 1, Medium: 2, Hard: 3 };
const SORTERS = {
  order: (a, b) => a.order - b.order,
  'order-desc': (a, b) => b.order - a.order,
  difficulty: (a, b) => DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty] || a.order - b.order,
  title: (a, b) => a.title.localeCompare(b.title),
};
const PAGE_LIMIT_DEFAULT = 12;
const PAGE_LIMIT_MAX = 50;

// Filters, sorts and slices one page out of a student's (already access-limited) question list.
// `total` is the size of the filtered list, so the client can render page controls.
export function pageTasks(tasks, query = {}) {
  const limit = Math.min(Math.max(Math.floor(Number(query.limit)) || PAGE_LIMIT_DEFAULT, 1), PAGE_LIMIT_MAX);
  const search = typeof query.search === 'string' ? query.search.trim().toLowerCase() : '';
  const only = (value) => (typeof value === 'string' && value ? value : null);
  const difficulty = only(query.difficulty);
  const status = only(query.status);
  const topic = only(query.topic);
  const sorter = SORTERS[query.sort] || SORTERS.order;

  const matches = tasks
    .filter((t) => (!search || t.title.toLowerCase().includes(search))
      && (!difficulty || t.difficulty === difficulty)
      && (!status || t.status === status)
      && (!topic || t.category === topic))
    .sort(sorter);

  const pages = Math.max(Math.ceil(matches.length / limit), 1);
  const page = Math.min(Math.max(Math.floor(Number(query.page)) || 1, 1), pages);
  return { tasks: matches.slice((page - 1) * limit, page * limit), page, limit, total: matches.length };
}

export async function listTasks(req, res) {
  const language = req.query.language || 'c';
  if (!LANGUAGES.includes(language)) {
    return res.status(400).json({ message: 'Unsupported programming language.' });
  }
  const { withStatus, categories, completed, continueTask } = await buildTaskList(
    req.user, language, await getStatusMap(req.user._id),
  );

  // ?summary=true leaves the question list out (counts, categories and "continue" only).
  // ?category=<slug> returns only that topic's questions. ?resumeSlug=<slug> adds that
  // question as `resumeTask` when it exists and is unfinished.
  const summaryOnly = req.query.summary === 'true';
  const onlyCategory = typeof req.query.category === 'string' ? req.query.category : null;
  const resumeTask = typeof req.query.resumeSlug === 'string'
    ? withStatus.find((t) => t.slug === req.query.resumeSlug && t.status !== 'completed')
    : null;
  // ?page=<n> switches to paged mode: filters (search, difficulty, status, topic), sort and limit
  // are applied here and only that page of questions is returned, plus `total` for the filtered list.
  const paged = !summaryOnly && req.query.page !== undefined;
  const tasksOut = summaryOnly
    ? undefined
    : onlyCategory ? withStatus.filter((t) => t.category === onlyCategory) : withStatus;
  const pageOut = paged ? pageTasks(tasksOut, req.query) : null;

  res.json({
    ...(pageOut ? pageOut : tasksOut && { tasks: tasksOut }),
    ...(resumeTask && { resumeTask: { slug: resumeTask.slug, title: resumeTask.title, category: resumeTask.category } }),
    categories,
    stats: statsOf(withStatus, completed),
    continueTask: continueOf({ language, continueTask }),
  });
}

export async function getTask(req, res) {
  const task = await Task.findOne({ slug: req.params.slug }).lean();
  if (!task) return res.status(404).json({ message: 'Task not found' });
  const language = task.language ?? 'c';
  const cutoff = await proCutoff(req.user, language);
  if (!canAccessTask(req.user, task, cutoff)) {
    return res.status(403).json({
      message: 'This topic is locked. Ask your admin to unlock it for you.',
      code: 'ACCESS_LOCKED',
    });
  }

  const languageOnly = language === 'c' ? { $or: [{ language: 'c' }, { language: { $exists: false } }] } : { language };
  const nextFilter = cutoff
    ? { ...languageOnly, order: { $gt: task.order, $lte: cutoff } }
    : !hasLanguageLearningAccess(req.user, language)
    ? {
      category: FIRST_CATEGORY[language],
      questionOrder: { $gt: task.questionOrder, $lte: FREE_QUESTION_LIMIT },
      ...(language === 'c'
        ? { $or: [{ language: 'c' }, { language: { $exists: false } }] }
        : { language }),
    }
    : language === 'c'
      ? { order: { $gt: task.order }, $or: [{ language: 'c' }, { language: { $exists: false } }] }
      : { language, order: { $gt: task.order } };
  // Only this task's status is needed, so don't aggregate every submission the user has.
  const [next, solved, attempted] = await Promise.all([
    Task.findOne(nextFilter).sort({ order: 1 }).select('slug').lean(),
    Submission.exists({ user: req.user._id, task: task._id, status: 'Accepted' }),
    Submission.exists({ user: req.user._id, task: task._id }),
  ]);
  const guide = guideForQuestion(language, task.slug);
  const sampleTests = task.testCases
    .filter((tc) => !tc.isHidden)
    .map(({ input, expectedOutput }) => ({ input, expectedOutput }));

  // Hidden test cases and their expected answers are never returned.
  res.json({
    task: {
      id: task._id,
      slug: task.slug,
      title: task.title,
      category: task.category,
      questionOrder: task.questionOrder,
      language,
      difficulty: task.difficulty,
      description: task.description,
      ...((language !== 'c' || task.category === 'basics') && task.questionOrder <= 20
        ? { hint: task.hint }
        : {}),
      exampleInput: task.exampleInput,
      exampleOutput: task.exampleOutput,
      constraints: task.constraints,
      starterCode: task.starterCode,
      sampleTests,
      hiddenTestCount: task.testCases.length - sampleTests.length,
      ...(guide && { guide }),
      solutionAvailable: task.questionOrder >= 1 && task.questionOrder <= 20
        && (language !== 'c' || task.category === 'basics'),
      status: solved ? 'completed' : attempted ? 'attempted' : 'todo',
      nextSlug: next?.slug || null,
    },
  });
}

export async function getTaskSolution(req, res) {
  const task = await Task.findOne({ slug: req.params.slug })
    .select('+solution +solutionNotes')
    .lean();
  if (!task) return res.status(404).json({ message: 'Task not found' });
  const language = task.language ?? 'c';
  const supportedSolution = task.questionOrder >= 1 && task.questionOrder <= 20
    && (language !== 'c' || task.category === 'basics');
  if (!supportedSolution) {
    return res.status(404).json({ message: 'A worked solution is not available for this task' });
  }
  if (!canAccessTask(req.user, task, await proCutoff(req.user, language))) {
    return res.status(403).json({
      message: 'This topic is locked. Ask your admin to unlock it for you.',
      code: 'ACCESS_LOCKED',
    });
  }
  if (!task.solution || !task.solutionNotes) {
    return res.status(503).json({ message: 'The worked solution is not available yet' });
  }

  if (language !== 'c') {
    return res.json({ solution: task.solution, notes: task.solutionNotes });
  }
  res.json({ solution: task.solution, notes: task.solutionNotes });
}

// Questions to try after this one: the same topic and level, a little harder, or the next topic.
// Only ones the student can open and has not solved yet.
export async function similarTasks(req, res) {
  const task = await Task.findOne({ slug: req.params.slug }).select('slug title category difficulty order questionOrder language').lean();
  if (!task) return res.status(404).json({ message: 'Task not found' });
  const language = task.language ?? 'c';
  const cutoff = await proCutoff(req.user, language);
  if (!canAccessTask(req.user, task, cutoff)) return res.status(403).json({ message: 'This topic is locked.', code: 'ACCESS_LOCKED' });

  const languageFilter = language === 'c' ? { $or: [{ language: 'c' }, { language: { $exists: false } }] } : { language };
  const fields = 'slug title category difficulty order questionOrder language';
  // The rest of this topic, plus the questions that follow it (which reach into the next topic).
  const [sameTopic, following, solvedIds] = await Promise.all([
    Task.find({ ...languageFilter, category: task.category }).select(fields).lean(),
    Task.find({ ...languageFilter, order: { $gt: task.order } }).sort({ order: 1 }).limit(30).select(fields).lean(),
    Submission.distinct('task', { user: req.user._id, status: 'Accepted' }),
  ]);
  const seen = new Set();
  const candidates = [...sameTopic, ...following].filter((t) => !seen.has(String(t._id)) && seen.add(String(t._id)));
  const recommendations = recommend({
    task,
    candidates,
    solved: new Set(solvedIds.map(String)),
    canOpen: (candidate) => canAccessTask(req.user, { ...candidate, language }, cutoff),
  });
  res.json({ recommendations });
}

const CATEGORY_SLUGS = {
  c: new Set(CATEGORIES.map((c) => c.slug)),
  javascript: new Set(JAVASCRIPT_CATEGORIES.map((c) => c.slug)),
  python: new Set(PYTHON_CATEGORIES.map((c) => c.slug)),
};

// Who else is learning: per question how many people solved it (with a few faces), per topic how many
// learners, the top learners and your place among them, and the latest solves. With ?category it covers one
// topic, without it the whole language. Demo accounts and admins are left out.
export async function topicSocialHandler(req, res) {
  const language = req.query.language || 'c';
  const category = req.query.category;
  if (!LANGUAGES.includes(language) || (category !== undefined && (typeof category !== 'string' || !CATEGORY_SLUGS[language].has(category)))) {
    return res.status(400).json({ message: 'Unknown topic.' });
  }
  const languageFilter = language === 'c' ? { $or: [{ language: 'c' }, { language: { $exists: false } }] } : { language };
  const [social, scopeTasks, cutoff] = await Promise.all([
    topicSocial(language, category ?? null, req.user._id),
    Task.find({ ...languageFilter, ...(category && { category }) }).select('slug category order questionOrder language').lean(),
    proCutoff(req.user, language),
  ]);
  // Questions the viewer cannot open stay hidden here too, like everywhere else.
  const open = new Set(scopeTasks.filter((t) => canAccessTask(req.user, t, cutoff)).map((t) => t.slug));
  if (category && open.size === 0) return res.status(403).json({ message: 'This topic is locked.', code: 'ACCESS_LOCKED' });
  res.json({
    ...social,
    tasks: category ? Object.fromEntries(Object.entries(social.tasks).filter(([slug]) => open.has(slug))) : undefined,
    recent: social.recent.filter((r) => open.has(r.slug)),
  });
}

async function openTask(req, res) {
  const task = await Task.findOne({ slug: req.params.slug }).select('slug category order questionOrder language').lean();
  if (!task) {
    res.status(404).json({ message: 'Task not found' });
    return null;
  }
  if (!canAccessTask(req.user, task, await proCutoff(req.user, task.language ?? 'c'))) {
    res.status(403).json({ message: 'This topic is locked.', code: 'ACCESS_LOCKED' });
    return null;
  }
  return task;
}

// How other learners solved a question. Locked until the viewer has solved it themselves.
export async function listSolutions(req, res) {
  const sort = SOLUTION_SORTS.includes(req.query.sort) ? req.query.sort : 'liked';
  const task = await openTask(req, res);
  if (!task) return;
  res.json(await communitySolutions(task, req.user, sort));
}

export async function likeSolution(req, res) {
  const task = await openTask(req, res);
  if (!task) return;
  const result = await toggleSolutionLike(task, req.params.id, req.user);
  if (result.error === 404) return res.status(404).json({ message: 'Solution not found' });
  if (result.error === 400) return res.status(400).json({ message: 'You cannot like your own solution.' });
  if (result.error === 403) return res.status(403).json({ message: 'Solve this question first to like solutions.' });
  res.json(result);
}
