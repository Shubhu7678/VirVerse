import assert from 'node:assert/strict';
import test, { mock } from 'node:test';
import mongoose from 'mongoose';
import User from '../models/User.js';
import WebDevelopmentProgress from '../models/WebDevelopmentProgress.js';
import ActivityLog from '../models/ActivityLog.js';
import Task from '../models/Task.js';
import Submission from '../models/Submission.js';
import { periodWindow } from '../services/periodLeaderboard.js';
import { leaderboard } from '../controllers/leaderboardController.js';

const fakeResponse = () => ({ body: null, json(body) { this.body = body; return this } });

// Records every query the leaderboard makes, and answers the ranking query with the given rows.
function stubUsers({ rows = [], levels = [{ _id: 1 }] } = {}) {
  const original = { aggregate: User.aggregate, countDocuments: User.countDocuments };
  const calls = { pipelines: [], filters: [] };
  User.aggregate = async (pipeline) => {
    calls.pipelines.push(pipeline);
    return pipeline.some((stage) => stage.$group) ? levels : rows;
  };
  User.countDocuments = async (filter) => {
    calls.filters.push(filter);
    return 6;
  };
  return { calls, restore() { Object.assign(User, original) } };
}

const student = (overrides = {}) => ({ _id: new mongoose.Types.ObjectId(), points: 20, createdAt: new Date(), isDemo: false, platformRole: null, ...overrides });

test('the leaderboard ranks older accounts that never had an isDemo field stored', async () => {
  const stub = stubUsers();
  try {
    await leaderboard({ query: {}, user: student() }, fakeResponse());
    const matches = [...stub.calls.pipelines.map((pipeline) => pipeline[0].$match), ...stub.calls.filters];
    assert.ok(matches.length >= 4, 'ranking, levels, totals and own position are all queried');
    for (const filter of matches) {
      // `isDemo: false` would skip accounts where the field is missing; `$ne: true` keeps them.
      assert.deepEqual(filter.isDemo, { $ne: true });
      assert.equal(filter.platformRole, null);
    }
  } finally {
    stub.restore();
  }
})

test('the table lists everyone from rank 1 while the top three are returned separately', async () => {
  const first = student({ name: 'Dev', points: 30, level: 1 });
  const second = student({ name: 'Mohit', points: 20, level: 1 });
  const stub = stubUsers({ rows: [first, second] });
  try {
    const response = fakeResponse();
    await leaderboard({ query: { podium: 'true', page: '1', limit: '10' }, user: student() }, response);

    const tableSkip = stub.calls.pipelines.find((p) => p.some((s) => s.$skip !== undefined)).find((s) => s.$skip !== undefined).$skip;
    assert.equal(tableSkip, 0, 'page 1 of the table starts at the very first student');
    assert.deepEqual(response.body.entries.map((entry) => entry.rank), [1, 2]);
    assert.deepEqual(response.body.podium.map((entry) => entry.rank), [1, 2]);
    assert.equal(response.body.total, 6);
    assert.deepEqual(response.body.levels, [1]);
  } finally {
    stub.restore();
  }
})

test('filtering by level narrows the table but not the top three', async () => {
  const stub = stubUsers();
  try {
    await leaderboard({ query: { podium: 'true', level: '2' }, user: student() }, fakeResponse());
    const rankingMatches = stub.calls.pipelines.filter((p) => p.some((s) => s.$sort && s.$sort.points)).map((p) => p[0].$match);
    // The table is filtered to level 2; the top three and the people around you are over everyone.
    assert.equal(rankingMatches.filter((m) => m.level === 2).length, 1);
    assert.equal(rankingMatches.filter((m) => m.level === undefined && !m.$or).length, 2);

    stub.calls.pipelines.length = 0;
    await leaderboard({ query: { level: '1' }, user: student() }, fakeResponse());
    const levelOne = stub.calls.pipelines.find((p) => p.some((s) => s.$sort && s.$sort.points))[0].$match;
    // Accounts with no stored level count as level 1.
    assert.deepEqual(levelOne.$or, [{ level: 1 }, { level: { $exists: false } }, { level: null }]);
  } finally {
    stub.restore();
  }
})

test('only admins see solved counts, and finished HTML tasks are included', async () => {
  const learner = student({ name: 'Dev', solved: 3 });
  const stub = stubUsers({ rows: [learner] });
  const originalHtml = WebDevelopmentProgress.aggregate;
  let htmlMatch;
  WebDevelopmentProgress.aggregate = async (pipeline) => {
    htmlMatch = pipeline[0].$match;
    return [{ _id: learner._id, n: 2 }];
  };

  try {
    const asAdmin = fakeResponse();
    await leaderboard({ query: {}, user: student({ platformRole: 'super_admin' }) }, asAdmin);
    assert.equal(asAdmin.body.showSolved, true);
    assert.equal(asAdmin.body.entries[0].solved, 5, '3 coding questions plus 2 HTML tasks');
    assert.equal(htmlMatch.completed, true);

    const asStudent = fakeResponse();
    await leaderboard({ query: {}, user: student() }, asStudent);
    assert.equal(asStudent.body.showSolved, false);
    assert.equal('solved' in asStudent.body.entries[0], false);
  } finally {
    stub.restore();
    WebDevelopmentProgress.aggregate = originalHtml;
  }
})

test('a student also gets the few people ranked right around them', async () => {
  const rows = [student({ name: 'A', points: 40 }), student({ name: 'B', points: 30 })];
  const stub = stubUsers({ rows });
  try {
    const response = fakeResponse();
    await leaderboard({ query: {}, user: student() }, response);
    // countDocuments is stubbed to 6, so 6 people are ahead: three above, you, two below start at rank 4.
    const skips = stub.calls.pipelines.map((p) => p.find((s) => s.$skip !== undefined)?.$skip).filter((n) => n !== undefined);
    assert.ok(skips.includes(3));
    assert.deepEqual(response.body.neighbors.map((n) => n.rank), [4, 5]);
  } finally {
    stub.restore();
  }
})

const chain = (rows) => ({ select() { return this }, lean: async () => rows });

test('the weekly board ranks by points earned in the week, not by lifetime points', async () => {
  const ann = student({ name: 'Ann', points: 500, level: 6, createdAt: new Date('2026-01-01') });
  const bob = student({ name: 'Bob', points: 20, level: 1, createdAt: new Date('2026-02-01') });
  const original = { logs: ActivityLog.find, tasks: Task.find, users: User.find };
  ActivityLog.find = () => chain([
    { target: bob._id, meta: { task: 'hard-one', language: 'c' } },
    { target: bob._id, meta: { task: 'lesson', language: 'html' } },
    { target: ann._id, meta: { task: 'easy-one', language: 'c' } },
  ]);
  Task.find = () => chain([{ slug: 'hard-one', difficulty: 'Hard' }, { slug: 'easy-one', difficulty: 'Easy' }]);
  User.find = () => chain([ann, bob]);
  try {
    const response = fakeResponse();
    await leaderboard({ query: { period: 'week', podium: 'true' }, user: bob }, response);
    assert.deepEqual(response.body.entries.map((e) => [e.name, e.points]), [['Bob', 50], ['Ann', 10]]);
    assert.deepEqual(response.body.me, { rank: 1, points: 50, level: 1 });
    assert.equal(response.body.period, 'week');
    assert.equal(response.body.overall, 2);
  } finally {
    ActivityLog.find = original.logs; Task.find = original.tasks; User.find = original.users;
  }
})

test('someone with no points this week is told they are unranked instead of given a rank', async () => {
  const original = { logs: ActivityLog.find };
  ActivityLog.find = () => chain([]);
  try {
    const response = fakeResponse();
    await leaderboard({ query: { period: 'month' }, user: student({ level: 3 }) }, response);
    assert.deepEqual(response.body.me, { rank: null, points: 0, level: 3 });
    assert.equal(response.body.overall, 0);
  } finally {
    ActivityLog.find = original.logs;
  }
})

test('weeks start on Monday and months on the 1st, both in UTC', () => {
  const wednesday = new Date('2026-11-25T10:00:00Z');
  assert.equal(periodWindow('week', wednesday).start.toISOString(), '2026-11-23T00:00:00.000Z');
  assert.equal(periodWindow('week', wednesday).resetsAt.toISOString(), '2026-11-30T00:00:00.000Z');
  assert.equal(periodWindow('month', wednesday).start.toISOString(), '2026-11-01T00:00:00.000Z');
  assert.equal(periodWindow('month', wednesday).resetsAt.toISOString(), '2026-12-01T00:00:00.000Z');
  assert.equal(periodWindow('week', new Date('2026-11-29T23:00:00Z')).start.toISOString(), '2026-11-23T00:00:00.000Z');
})

test('a public profile shows only the safe fields and a rank', async () => {
  const { publicProfile } = await import('../controllers/publicProfileController.js');
  const id = new mongoose.Types.ObjectId();
  const row = { _id: id, name: 'Zen', email: 'zen@example.com', avatarUrl: null, level: 4, points: 340, createdAt: new Date('2026-01-01'), lastActiveAt: new Date(), unlockedLanguages: ['c'], proLanguages: [] };
  const find = mock.method(User, 'findOne', () => ({ select: () => ({ lean: async () => row }) }));
  const count = mock.method(User, 'countDocuments', async (filter) => (filter.$or ? 6 : 40));
  let calls = 0;
  const subs = mock.method(Submission, 'aggregate', async () => (calls++ === 0 ? [{ _id: '2026-03-02' }, { _id: '2026-03-01' }] : [{ _id: 'python' }]));
  const html = mock.method(WebDevelopmentProgress, 'aggregate', async () => [{ _id: '2026-03-02' }]);
  const htmlSeen = mock.method(WebDevelopmentProgress, 'exists', async () => ({ _id: 1 }));
  const res = { body: null, code: 200, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await publicProfile({ params: { id: id.toString() } }, res);
  assert.equal(res.body.profile.rank, 7);
  assert.equal(res.body.profile.overall, 40);
  assert.equal(res.body.profile.tier, 'plus');
  assert.equal(res.body.profile.online, true);
  assert.equal('email' in res.body.profile, false, 'no email is ever sent');
  assert.deepEqual(res.body.activity, [{ date: '2026-03-01', count: 1 }, { date: '2026-03-02', count: 1 }], 'days are active or not, never counts');
  assert.deepEqual(res.body.profile.languages, ['python', 'html']);
  find.mock.restore(); count.mock.restore(); subs.mock.restore(); html.mock.restore(); htmlSeen.mock.restore();
  const bad = { code: 200, status(c) { this.code = c; return this; }, json() { return this; } };
  await publicProfile({ params: { id: 'nope' } }, bad);
  assert.equal(bad.code, 404);
});
