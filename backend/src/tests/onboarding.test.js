import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import User from '../models/User.js';
import Task from '../models/Task.js';
import { completeOnboarding } from '../controllers/onboardingController.js';

const reply = () => ({ code: 200, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } });
const fresh = (extra = {}) => new User({ name: 'New', email: 'new@example.com', password: 'longenough1', ...extra });

test('only brand-new learners with no points are sent to onboarding', () => {
  assert.equal(fresh().toSafeObject().needsOnboarding, true);
  assert.equal(fresh({ points: 20 }).toSafeObject().needsOnboarding, false, 'someone who already solved something');
  assert.equal(fresh({ onboarding: { done: true } }).toSafeObject().needsOnboarding, false, 'already finished or skipped');
  assert.equal(fresh({ platformRole: 'super_admin' }).toSafeObject().needsOnboarding, false);
  assert.equal(fresh({ isDemo: true }).toSafeObject().needsOnboarding, false);
  const old = fresh();
  old.createdAt = new Date(Date.now() - 30 * 86400000);
  assert.equal(old.toSafeObject().needsOnboarding, false, 'an old account is never interrupted');
});

test('choices are saved once and the response says which question to open first', async () => {
  const update = mock.method(User, 'findByIdAndUpdate', async (_id, change) => fresh({ onboarding: change.$set.onboarding }));
  const find = mock.method(Task, 'findOne', () => ({ sort: () => ({ select: () => ({ lean: async () => ({ slug: 'hello-world', title: 'Hello World', language: 'c' }) }) }) }));
  const res = reply();
  await completeOnboarding({ user: { _id: 'u1', isDemo: false, platformRole: null }, body: { language: 'c', dailyGoal: 3 } }, res);
  assert.deepEqual(res.body.start, { language: 'c', slug: 'hello-world', title: 'Hello World' });
  assert.equal(res.body.user.needsOnboarding, false);
  assert.deepEqual(res.body.user.onboarding, { language: 'c', dailyGoal: 3 });

  const html = reply();
  await completeOnboarding({ user: { _id: 'u1' }, body: { language: 'html', dailyGoal: 1 } }, html);
  assert.equal(html.body.start, null, 'the HTML course has no first question; the page opens its own course');
  assert.equal(html.body.language, 'html');

  const skipped = reply();
  await completeOnboarding({ user: { _id: 'u1' }, body: {} }, skipped);
  assert.equal(skipped.code, 200);
  assert.equal(skipped.body.start, null);
  update.mock.restore(); find.mock.restore();
});

test('bad choices and non-student accounts are refused', async () => {
  for (const body of [{ language: 'ruby' }, { language: 'c', dailyGoal: 7 }]) {
    const res = reply();
    await completeOnboarding({ user: { _id: 'u1' }, body }, res);
    assert.equal(res.code, 400);
  }
  const demo = reply();
  await completeOnboarding({ user: { _id: 'd', isDemo: true }, body: { language: 'c' } }, demo);
  assert.equal(demo.code, 403);
});
