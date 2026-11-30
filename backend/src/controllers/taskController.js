import Task from '../models/Task.js';
import Submission from '../models/Submission.js';
import { CATEGORIES } from '../config/categories.js';
import { JAVASCRIPT_CATEGORIES } from '../config/javascriptCategories.js';
import { PYTHON_CATEGORIES } from '../config/pythonCategories.js';
import { guideForQuestion } from '../data/guides/index.js';
import { canAccessTask, hasLanguageLearningAccess, FIRST_CATEGORY, FREE_QUESTION_LIMIT } from '../services/learningAccess.js';
import { proCutoff } from '../services/proCutoff.js';
import { recommend } from '../services/recommendations.js';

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
  const lists = await Promise.all(LANGUAGES.map((l) => buildTaskList(req.user, l, statusMap)));
  const out = {};
  for (const list of lists) {
    out[list.language] = {
      ...statsOf(list.withStatus, list.completed),
      topics: list.categories.length,
      unlockedTopics: list.categories.filter((c) => !c.locked).length,
      continueTask: continueOf(list),
    };
  }
  res.json(out);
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
