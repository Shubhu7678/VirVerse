import Task from '../models/Task.js';
import Submission from '../models/Submission.js';
import User from '../models/User.js';

// Same rule as the leaderboard: demo accounts and admins are not shown to other learners.
const rankable = { platformRole: null, isDemo: { $ne: true } };
const CACHE_MS = 60 * 1000;
const FACES = 3;
const TOP = 5;
const RECENT = 5;

const person = (u) => ({ id: String(u._id), name: u.name, avatarUrl: u.avatarUrl ?? null });

/**
 * Turns first-solve rows ({ task, user, at }) into what the topic page shows: per question how many people
 * solved it and the latest few faces, the topic's top learners, and the latest solves.
 * Also per topic (`category`): how many learners, how many finished it, and a few faces.
 * `tasks` are { _id, slug, title, category }; `users` maps user id -> { _id, name, avatarUrl } (only people who may be shown).
 */
export function summarizeSolves(rows, tasks, users, now = Date.now()) {
  const taskById = new Map(tasks.map((t) => [String(t._id), t]));
  const shown = rows
    .filter((r) => users.has(String(r.user)) && taskById.has(String(r.task)))
    .sort((a, b) => new Date(b.at) - new Date(a.at));

  const perTask = {};
  const perUser = new Map();
  const topicSize = new Map();
  tasks.forEach((t) => topicSize.set(t.category, (topicSize.get(t.category) ?? 0) + 1));
  const perTopicUser = new Map(); // category -> Map(user id -> solved there)
  const topicFaces = {};
  for (const r of shown) {
    const slug = taskById.get(String(r.task)).slug;
    const entry = (perTask[slug] ??= { solvers: 0, faces: [] });
    entry.solvers += 1;
    if (entry.faces.length < FACES) entry.faces.push(person(users.get(String(r.user))));

    const id = String(r.user);
    const u = perUser.get(id) ?? { id, solved: 0, lastAt: r.at };
    u.solved += 1;
    perUser.set(id, u);

    const cat = taskById.get(String(r.task)).category;
    if (cat) {
      const inTopic = perTopicUser.get(cat) ?? new Map();
      if (!inTopic.has(id)) {
        const faces = (topicFaces[cat] ??= []);
        if (faces.length < FACES) faces.push(person(users.get(id)));
      }
      inTopic.set(id, (inTopic.get(id) ?? 0) + 1);
      perTopicUser.set(cat, inTopic);
    }
  }
  const topics = {};
  for (const [cat, inTopic] of perTopicUser) {
    const size = topicSize.get(cat) ?? 0;
    topics[cat] = {
      learners: inTopic.size,
      finished: [...inTopic.values()].filter((n) => size > 0 && n >= size).length,
      faces: topicFaces[cat] ?? [],
    };
  }

  // Most solved first; on a tie, whoever got there first (their latest solve is older).
  const ranking = [...perUser.values()].sort((a, b) => b.solved - a.solved || new Date(a.lastAt) - new Date(b.lastAt));
  const recent = shown.slice(0, RECENT).map((r) => {
    const t = taskById.get(String(r.task));
    return { ...person(users.get(String(r.user))), slug: t.slug, title: t.title, category: t.category, at: r.at };
  });
  const today = shown.filter((r) => now - new Date(r.at) < 24 * 60 * 60 * 1000).length;

  return {
    tasks: perTask,
    topics,
    today,
    learners: ranking.length,
    finished: ranking.filter((u) => u.solved >= tasks.length && tasks.length > 0).length,
    ranking,
    recent,
  };
}

/** Puts the viewer into the cached topic summary: the top few, plus the viewer's own place. */
export function withViewer(summary, users, meId) {
  const top = summary.ranking.slice(0, TOP).map((u, i) => ({ ...person(users.get(u.id)), solved: u.solved, rank: i + 1 }));
  const index = summary.ranking.findIndex((u) => u.id === meId);
  return {
    tasks: summary.tasks,
    topics: summary.topics,
    today: summary.today,
    learners: summary.learners,
    finished: summary.finished,
    recent: summary.recent,
    top,
    me: index === -1 ? null : { rank: index + 1, solved: summary.ranking[index].solved },
  };
}

const cache = new Map();

export function resetTopicSocialCacheForTests() {
  cache.clear();
}

async function load(language, category) {
  const languageFilter = language === 'c' ? { $or: [{ language: 'c' }, { language: { $exists: false } }] } : { language };
  const tasks = await Task.find({ ...languageFilter, ...(category && { category }) }).select('_id slug title category').lean();
  if (tasks.length === 0) return { summary: summarizeSolves([], [], new Map()), users: new Map() };
  const grouped = await Submission.aggregate([
    { $match: { task: { $in: tasks.map((t) => t._id) }, status: 'Accepted', expiresAt: null } },
    { $group: { _id: { task: '$task', user: '$user' }, at: { $min: '$createdAt' } } },
  ]);
  const rows = grouped.map((g) => ({ task: g._id.task, user: g._id.user, at: g.at }));
  const ids = [...new Set(rows.map((r) => String(r.user)))];
  const found = ids.length
    ? await User.find({ _id: { $in: ids }, ...rankable }).select('name avatarUrl').lean()
    : [];
  const users = new Map(found.map((u) => [String(u._id), u]));
  return { summary: summarizeSolves(rows, tasks, users), users };
}

/**
 * Social data for one viewer, for one topic or (with no `category`) a whole language, from a summary cached
 * for a minute.
 */
export async function topicSocial(language, category, meId) {
  const key = `${language}:${category ?? '*'}`;
  let hit = cache.get(key);
  if (!hit || Date.now() - hit.at > CACHE_MS) {
    hit = { at: Date.now(), ...(await load(language, category)) };
    cache.set(key, hit);
  }
  return withViewer(hit.summary, hit.users, String(meId));
}
