import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import User from '../models/User.js';
import { buildSkills, skillLevel } from '../services/skills.js';
import { setSharing, sharedProfile } from '../controllers/shareController.js';

const reply = () => ({ body: null, code: 200, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }, set() { return this; } });

test('skills count topics finished, questions by difficulty and a level from the share solved', () => {
  const totals = [
    { _id: { language: 'c', category: 'basics' }, total: 4 },
    { _id: { language: 'c', category: 'variables' }, total: 10 },
    { _id: { language: 'python', category: 'python-basics' }, total: 5 },
  ];
  const solved = [
    { _id: { language: 'c', category: 'basics', difficulty: 'Easy' }, solved: 3 },
    { _id: { language: 'c', category: 'basics', difficulty: 'Hard' }, solved: 1 },
    { _id: { language: 'c', category: 'variables', difficulty: 'Medium' }, solved: 2 },
  ];
  const [c, js, py] = buildSkills(totals, solved);
  assert.equal(c.solved, 6);
  assert.equal(c.total, 14);
  assert.equal(c.topicsDone, 1, 'basics is fully solved');
  assert.equal(c.topicsTotal, 2);
  assert.deepEqual(c.byDifficulty, { Easy: 3, Medium: 2, Hard: 1 });
  assert.equal(c.skill.id, 'advanced');
  assert.equal(js.solved, 0);
  assert.equal(py.skill.id, 'beginner');
  assert.equal(skillLevel(9).id, 'beginner');
  assert.equal(skillLevel(70).id, 'expert');
});

test('turning sharing on makes a link once, and off removes it', async () => {
  const update = mock.method(User, 'updateOne', async () => ({}));
  const on = reply();
  await setSharing({ user: { _id: 'u1', isDemo: false, platformRole: null }, body: { enabled: true } }, on);
  assert.match(on.body.shareSlug, /^[A-Za-z0-9_-]{12}$/);
  const again = reply();
  await setSharing({ user: { _id: 'u1', shareSlug: 'abcDEF123456', isDemo: false, platformRole: null }, body: { enabled: true } }, again);
  assert.equal(again.body.shareSlug, 'abcDEF123456', 'the same link is kept while sharing stays on');
  const off = reply();
  await setSharing({ user: { _id: 'u1', isDemo: false, platformRole: null }, body: { enabled: false } }, off);
  assert.equal(off.body.shareSlug, null);
  assert.equal(update.mock.callCount(), 2);
  const demo = reply();
  await setSharing({ user: { _id: 'd', isDemo: true }, body: { enabled: true } }, demo);
  assert.equal(demo.code, 403);
  update.mock.restore();
});

test('a malformed or unknown link is a 404 and never reaches the database', async () => {
  const find = mock.method(User, 'findOne', () => { throw new Error('should not be queried'); });
  const res = reply();
  await sharedProfile({ params: { slug: 'x' } }, res);
  assert.equal(res.code, 404);
  find.mock.restore();
});
