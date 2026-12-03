import mongoose from 'mongoose';
import Submission from '../models/Submission.js';
import SolutionLike from '../models/SolutionLike.js';
import User from '../models/User.js';

// Same rule as the leaderboard: demo accounts and admins are not shown to other learners.
const rankable = { platformRole: null, isDemo: { $ne: true } };
export const SOLUTION_SORTS = ['liked', 'short', 'new'];
const LIMIT = 50;

/** Lines that hold code, not blank ones. */
export const countLines = (code) => String(code ?? '').split('\n').filter((line) => line.trim()).length;

/**
 * Orders solutions: `liked` most likes first (on a tie, whoever solved it first), `short` fewest lines
 * (then fewest characters), `new` latest first. Each solution is { likes, lines, code, at }.
 */
export function sortSolutions(list, sort = 'liked') {
  const time = (s) => new Date(s.at).getTime();
  const by = {
    liked: (a, b) => b.likes - a.likes || time(a) - time(b),
    short: (a, b) => a.lines - b.lines || a.code.length - b.code.length || time(a) - time(b),
    new: (a, b) => time(b) - time(a),
  }[sort] ?? (() => 0);
  return [...list].sort(by);
}

const hasSolved = (viewer, task) => Submission.exists({ user: viewer._id, task: task._id, status: 'Accepted' });

/**
 * The Solutions tab of a question: each learner's latest accepted code, with likes. Locked until the
 * viewer has solved the question themselves (admins can always look), so it never gives the answer away.
 */
export async function communitySolutions(task, viewer, sort = 'liked') {
  const meId = String(viewer._id);
  const latest = await Submission.aggregate([
    { $match: { task: task._id, status: 'Accepted', $or: [{ expiresAt: null }, { user: viewer._id }] } },
    { $sort: { createdAt: -1 } },
    { $group: { _id: '$user', submission: { $first: '$_id' }, code: { $first: '$code' }, at: { $first: '$createdAt' } } },
  ]);
  const people = await User.find({ _id: { $in: latest.map((s) => s._id) }, ...rankable }).select('name avatarUrl').lean();
  const shown = new Map(people.map((u) => [String(u._id), u]));
  if (!shown.has(meId) && latest.some((s) => String(s._id) === meId)) shown.set(meId, viewer);
  const rows = latest.filter((s) => shown.has(String(s._id)));
  const count = rows.filter((s) => String(s._id) !== meId).length;

  const solved = rows.some((s) => String(s._id) === meId);
  if (!solved && !viewer.platformRole) {
    // A few faces for the locked screen, nothing else.
    const faces = rows.slice(0, 3).map((s) => shown.get(String(s._id))).map((u) => ({ id: String(u._id), name: u.name, avatarUrl: u.avatarUrl ?? null }));
    return { locked: true, count, faces };
  }

  const ids = rows.map((s) => s.submission);
  const [counts, mine] = await Promise.all([
    SolutionLike.aggregate([{ $match: { submission: { $in: ids } } }, { $group: { _id: '$submission', n: { $sum: 1 } } }]),
    SolutionLike.find({ task: task._id, user: viewer._id }).select('submission').lean(),
  ]);
  const likes = new Map(counts.map((c) => [String(c._id), c.n]));
  const liked = new Set(mine.map((l) => String(l.submission)));
  const solutions = rows.map((s) => {
    const u = shown.get(String(s._id));
    return {
      id: String(s.submission),
      user: { id: String(u._id), name: u.name, avatarUrl: u.avatarUrl ?? null },
      code: s.code,
      lines: countLines(s.code),
      likes: likes.get(String(s.submission)) ?? 0,
      liked: liked.has(String(s.submission)),
      mine: String(s._id) === meId,
      at: s.at,
    };
  });
  const own = solutions.find((s) => s.mine) ?? null;
  return {
    locked: false,
    count,
    mine: own,
    solutions: sortSolutions(solutions.filter((s) => !s.mine), sort).slice(0, LIMIT),
  };
}

/** Likes or unlikes someone else's solution. Only for learners who solved the question too. */
export async function toggleSolutionLike(task, submissionId, viewer) {
  if (!mongoose.isValidObjectId(submissionId)) return { error: 404 };
  const submission = await Submission.findOne({ _id: submissionId, task: task._id, status: 'Accepted', expiresAt: null }).select('user').lean();
  if (!submission) return { error: 404 };
  if (String(submission.user) === String(viewer._id)) return { error: 400 };
  if (!viewer.platformRole && !(await hasSolved(viewer, task))) return { error: 403 };
  const removed = await SolutionLike.findOneAndDelete({ submission: submission._id, user: viewer._id });
  if (!removed) {
    try {
      await SolutionLike.create({ submission: submission._id, task: task._id, user: viewer._id });
    } catch (error) {
      if (error?.code !== 11000) throw error; // a double click: already liked
    }
  }
  const likes = await SolutionLike.countDocuments({ submission: submission._id });
  return { liked: !removed, likes };
}
