import Task from '../models/Task.js';
import { CATEGORIES } from '../config/categories.js';
import { JAVASCRIPT_CATEGORIES } from '../config/javascriptCategories.js';
import { PYTHON_CATEGORIES } from '../config/pythonCategories.js';
import { PRACTICE } from '../data/practice/index.js';
import { GUIDES } from '../data/guides/index.js';

// Turns the page a student is on into a short line others can read ("Solving “Sum of an array”").
// The browser only sends the page address; every label is written here, so nobody can put their own text in
// front of other students. Pages that are not about learning get a plain line and no link.

const LANGUAGES = { c: 'C', javascript: 'JavaScript', python: 'Python' };
const CATEGORY_NAMES = Object.fromEntries([...CATEGORIES, ...JAVASCRIPT_CATEGORIES, ...PYTHON_CATEGORIES].map((c) => [c.slug, c.name]));
const PATH_RE = /^\/[A-Za-z0-9/_-]{0,150}$/;

export const isPresencePath = (path) => typeof path === 'string' && PATH_RE.test(path);

const sectionTitle = (language, slug) => PRACTICE[language]?.sections.find((s) => s.slug === slug)?.title;
const guideTitle = (slug) => GUIDES.python.find((g) => g.slug === slug)?.title;

/** What a page is, without touching the database. Question pages also return the slug to look up. */
export function describePath(path) {
  if (!isPresencePath(path)) return null;
  const parts = path.split('/').filter(Boolean);
  // Language-prefixed pages (/javascript/..., /python/...); everything else is C.
  const language = parts[0] === 'javascript' || parts[0] === 'python' ? parts.shift() : 'c';
  const lang = LANGUAGES[language];
  const [page, slug] = parts;
  const learning = (text, extra = {}) => ({ text, language, to: path, ...extra });

  if (page === 'tasks' && slug) return learning(`Solving a ${lang} question`, { taskSlug: slug });
  if (page === 'topics' && slug) return learning(`Studying ${CATEGORY_NAMES[slug] ?? `${lang} topics`}`);
  if (page === 'quiz-zone') {
    const title = slug && sectionTitle(language, slug);
    return learning(title ? `${lang} quiz: ${title}` : `In the ${lang} quiz zone`);
  }
  if (page === 'playground') return learning(`Coding in the ${lang} playground`);
  if (page === 'guide') {
    const title = slug && guideTitle(slug);
    return learning(title ? `Reading “${title}”` : 'Reading the Python guide');
  }
  if (page === 'completed') return { text: 'Reviewing solved questions', language };
  if (language !== 'c' && !page) return learning(`Browsing ${lang} questions`);

  // The rest only exist without a language prefix.
  if (language !== 'c') return null;
  if (!page || page === 'tasks') return page ? learning('Browsing C questions') : null;
  if (page === 'web-development') return { text: 'Learning HTML', language: 'html', to: path };
  const plain = {
    dashboard: 'On the dashboard',
    chat: 'In the community chat',
    leaderboard: 'Checking the leaderboard',
    submissions: 'Looking at past submissions',
    profile: 'Looking at a profile',
    u: 'Looking at a profile',
    settings: 'In settings',
  }[page];
  return plain ? { text: plain, language: null } : null;
}

/** Labels for many pages at once, with question titles filled in from one database read. */
export async function describePaths(paths) {
  const described = paths.map(describePath);
  const slugs = [...new Set(described.map((d) => d?.taskSlug).filter(Boolean))];
  const titles = new Map();
  if (slugs.length) {
    const tasks = await Task.find({ slug: { $in: slugs } }).select('slug title').lean();
    for (const t of tasks) titles.set(t.slug, t.title);
  }
  return described.map((d) => {
    if (!d) return null;
    const { taskSlug, ...rest } = d;
    if (taskSlug && titles.has(taskSlug)) rest.text = `Solving “${titles.get(taskSlug)}”`;
    return rest;
  });
}
