import User from '../models/User.js';
import WebDevelopmentProgress from '../models/WebDevelopmentProgress.js';
import { TIER_EXPRESSION, isAdmin } from '../services/learningAccess.js';
import { PERIODS, periodWindow, rankPeriod } from '../services/periodLeaderboard.js';

// `$ne: true` also matches older accounts that never had an isDemo field stored; `isDemo: false` would skip them.
const rankable = { platformRole: null, isDemo: { $ne: true } };

const PODIUM_SIZE = 3;
const NEIGHBORS_ABOVE = 3;
const NEIGHBORS_BELOW = 2;

// Accounts from before levels existed have no level stored, and count as level 1.
const levelMatch = (level) => {
  if (!Number.isInteger(level) || level < 1) return {};
  return level === 1 ? { $or: [{ level: 1 }, { level: { $exists: false } }, { level: null }] } : { level };
};

// Weekly and monthly boards rank by points earned inside the window, so newcomers can compete from day one.
async function periodBoard(req, res, period, { page, limit, admin }) {
  const { start, resetsAt } = periodWindow(period);
  const full = (await rankPeriod(start, rankable)).map((u, i) => ({ ...u, rank: i + 1 }));
  const wantedLevel = Number(req.query.level);
  const table = Number.isInteger(wantedLevel) && wantedLevel >= 1 ? full.filter((u) => u.level === wantedLevel) : full;
  const toEntry = (u) => ({ id: u._id, rank: u.rank, name: u.name, points: u.points, level: u.level, avatarUrl: u.avatarUrl ?? null, tier: u.tier ?? 'free', you: String(u._id) === String(req.user._id) });

  let me = null;
  let neighbors;
  if (!admin && !req.user.isDemo) {
    const index = full.findIndex((u) => String(u._id) === String(req.user._id));
    me = index >= 0
      ? { rank: index + 1, points: full[index].points, level: full[index].level }
      : { rank: null, points: 0, level: req.user.level ?? 1 };
    if (index >= 0) neighbors = full.slice(Math.max(index - NEIGHBORS_ABOVE, 0), index + 1 + NEIGHBORS_BELOW).map(toEntry);
  }

  res.json({
    ...(req.query.podium === 'true' && { podium: full.slice(0, PODIUM_SIZE).map(toEntry) }),
    entries: table.slice((page - 1) * limit, page * limit).map(toEntry),
    total: table.length,
    overall: full.length,
    levels: [...new Set(full.map((u) => u.level))].sort((a, b) => a - b),
    page,
    limit,
    me,
    ...(neighbors && { neighbors }),
    period,
    resetsAt,
    showSolved: false,
  });
}

// Students see names, levels and points only. Admins also see how many questions each student solved,
// counting finished HTML lessons and projects too.
export async function leaderboard(req, res) {
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const admin = isAdmin(req.user);
  if (PERIODS.includes(req.query.period)) return periodBoard(req, res, req.query.period, { page, limit, admin });
  const tableMatch = { ...rankable, ...levelMatch(Number(req.query.level)) };
  const skip = (page - 1) * limit;

  const ranked = (match, from, count) => User.aggregate([
    { $match: match },
    { $sort: { points: -1, createdAt: 1 } },
    { $skip: from },
    { $limit: count },
    {
      $project: {
        name: 1,
        points: { $ifNull: ['$points', 0] },
        contestPoints: { $ifNull: ['$contestPoints', 0] },
        level: { $ifNull: ['$level', 1] },
        avatarUrl: { $ifNull: ['$avatarUrl', null] },
        tier: TIER_EXPRESSION,
        ...(admin && { solved: { $size: { $ifNull: ['$completedTaskIds', []] } } }),
      },
    },
  ]);

  // The top three are the same on every page and ignore the level filter. The table lists everyone,
  // top three included, so each person can find their own row.
  const [rows, podiumRows, total, overall, levelRows] = await Promise.all([
    ranked(tableMatch, skip, limit),
    req.query.podium === 'true' ? ranked(rankable, 0, PODIUM_SIZE) : [],
    User.countDocuments(tableMatch),
    User.countDocuments(rankable),
    User.aggregate([
      { $match: rankable },
      { $group: { _id: { $ifNull: ['$level', 1] } } },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const htmlSolved = new Map();
  if (admin) {
    const ids = [...rows, ...podiumRows].map((r) => r._id);
    const counts = await WebDevelopmentProgress.aggregate([
      { $match: { user: { $in: ids }, completed: true } },
      { $group: { _id: '$user', n: { $sum: 1 } } },
    ]);
    for (const { _id, n } of counts) htmlSolved.set(String(_id), n);
  }

  // The student's own position among everyone, even when they are not on the requested page.
  let me = null;
  let neighborRows = [];
  let neighborFrom = 0;
  if (!admin && !req.user.isDemo) {
    const ahead = await User.countDocuments({
      ...rankable,
      $or: [
        { points: { $gt: req.user.points ?? 0 } },
        { points: req.user.points ?? 0, createdAt: { $lt: req.user.createdAt } },
      ],
    });
    me = { rank: ahead + 1, points: req.user.points ?? 0, contestPoints: req.user.contestPoints ?? 0, level: req.user.level ?? 1 };
    // The few students right around you, so the next person to pass is always in view.
    const above = Math.min(ahead, NEIGHBORS_ABOVE);
    neighborRows = await ranked(rankable, ahead - above, above + 1 + NEIGHBORS_BELOW);
    neighborFrom = ahead - above;
  }

  const toEntry = (from) => (r, i) => ({
    id: r._id,
    rank: from + i + 1,
    name: r.name,
    points: r.points,
    contestPoints: r.contestPoints ?? 0,
    level: r.level,
    avatarUrl: r.avatarUrl ?? null,
    tier: r.tier ?? 'free',
    you: String(r._id) === String(req.user._id),
    ...(admin && { solved: r.solved + (htmlSolved.get(String(r._id)) ?? 0) }),
  });

  res.json({
    ...(req.query.podium === 'true' && { podium: podiumRows.map(toEntry(0)) }),
    entries: rows.map(toEntry(skip)),
    total,
    overall,
    levels: levelRows.map((row) => row._id),
    page,
    limit,
    me,
    ...(me && { neighbors: neighborRows.map(toEntry(neighborFrom)) }),
    showSolved: admin,
  });
}
