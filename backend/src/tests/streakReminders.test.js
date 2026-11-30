import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Submission from '../models/Submission.js';
import EmailLog from '../models/EmailLog.js';
import WebDevelopmentProgress from '../models/WebDevelopmentProgress.js';
import { reminderEmail, runStreakReminders, streakEndingYesterday, unsubscribeToken, validUnsubscribe } from '../services/streakReminders.js';

process.env.JWT_SECRET ??= 'test-secret-test-secret-test-secret';

test('the streak counts days in a row ending yesterday, and ignores today', () => {
  const days = new Set(['2026-03-09', '2026-03-08', '2026-03-07', '2026-03-05']);
  assert.equal(streakEndingYesterday(days, '2026-03-10'), 3);
  assert.equal(streakEndingYesterday(new Set(['2026-03-10']), '2026-03-10'), 0, 'activity today does not make yesterday count');
  assert.equal(streakEndingYesterday(new Set(['2026-03-07']), '2026-03-10'), 0, 'a gap means there is no streak to save');
});

test('the unsubscribe link only works with its own signature', () => {
  const id = new mongoose.Types.ObjectId().toString();
  const token = unsubscribeToken(id);
  assert.equal(validUnsubscribe(id, token), true);
  assert.equal(validUnsubscribe(new mongoose.Types.ObjectId().toString(), token), false, 'a token is for one account only');
  assert.equal(validUnsubscribe(id, 'x'), false);
  assert.equal(validUnsubscribe(id, undefined), false);
});

test('the email names the streak, links to the dashboard and offers an unsubscribe link', () => {
  const id = new mongoose.Types.ObjectId().toString();
  const mail = reminderEmail({ name: 'Zen Kapoor', streak: 6, clientUrl: 'https://app.example', userId: id });
  assert.match(mail.subject, /6-day streak/);
  assert.match(mail.text, /Hi Zen,/);
  assert.match(mail.text, /https:\/\/app\.example\/dashboard/);
  assert.match(mail.text, new RegExp(`https://app\\.example/api/reminders/unsubscribe\\?u=${id}&t=`));
});

test('only students with a streak at risk are emailed, longest first, once, and a dry run sends nothing', async () => {
  const now = new Date('2026-03-10T14:30:00Z');
  const ids = Array.from({ length: 4 }, () => new mongoose.Types.ObjectId());
  const [long, short, today, one] = ids;
  const pair = (user, day) => ({ _id: { user, day } });
  // yesterday: long, short, one were active. today: only `today` student has solved something.
  const recent = [pair(long, '2026-03-09'), pair(short, '2026-03-09'), pair(one, '2026-03-09'), pair(today, '2026-03-09'), pair(today, '2026-03-10')];
  const history = [
    pair(long, '2026-03-09'), pair(long, '2026-03-08'), pair(long, '2026-03-07'), pair(long, '2026-03-06'),
    pair(short, '2026-03-09'), pair(short, '2026-03-08'),
    pair(one, '2026-03-09'),
  ];
  let call = 0;
  const subs = mock.method(Submission, 'aggregate', async () => (call++ === 0 ? recent : history));
  const html = mock.method(WebDevelopmentProgress, 'aggregate', async () => []);
  const find = mock.method(User, 'find', () => ({ select: () => ({ lean: async () => [long, short, one].map((_id, i) => ({ _id, name: `S${i}`, email: `s${i}@x.test`, lastActiveAt: null })) }) }));
  const update = mock.method(User, 'updateOne', async () => ({}));
  const count = mock.method(EmailLog, 'countDocuments', async () => 0);
  const sent = [];
  const send = async (mail) => { sent.push(mail); return { sent: true }; };

  const dry = await runStreakReminders({ now, dry: true, send, clientUrl: 'https://app.example' });
  assert.deepEqual([dry.atRisk, dry.selected, sent.length], [2, 2, 0], 'a streak of one day and a student who already solved today are left out');

  call = 0;
  const real = await runStreakReminders({ now, send, clientUrl: 'https://app.example' });
  assert.equal(real.sent, 2);
  assert.deepEqual(sent.map((m) => m.to), ['s0@x.test', 's1@x.test'], 'the longest streak is emailed first');
  assert.ok(sent.every((m) => m.type === 'streak-reminder'));
  assert.equal(update.mock.callCount(), 2, 'each emailed student is stamped so they are not emailed twice');
  for (const m of [subs, html, find, update, count]) m.mock.restore();
});

test('the scheduler endpoint refuses without the secret, and the unsubscribe page needs a valid signature', async () => {
  const { runReminders, unsubscribe } = await import('../controllers/reminderController.js');
  const reply = () => ({ code: 200, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }, send(b) { this.body = b; return this; }, type() { return this; } });
  const saved = process.env.CRON_SECRET;

  delete process.env.CRON_SECRET;
  let res = reply();
  await runReminders({ get: () => 'Bearer anything', query: {} }, res);
  assert.equal(res.code, 503, 'no secret configured: the endpoint never runs');

  process.env.CRON_SECRET = 'a-long-random-cron-secret';
  res = reply();
  await runReminders({ get: () => 'Bearer wrong', query: {} }, res);
  assert.equal(res.code, 401);
  process.env.CRON_SECRET = saved ?? '';
  if (!saved) delete process.env.CRON_SECRET;

  const id = new mongoose.Types.ObjectId().toString();
  const update = mock.method(User, 'updateOne', async () => ({}));
  res = reply();
  await unsubscribe({ query: { u: id, t: 'forged' } }, res);
  assert.equal(res.code, 400);
  assert.equal(update.mock.callCount(), 0, 'a forged link changes nothing');
  res = reply();
  await unsubscribe({ query: { u: id, t: unsubscribeToken(id) } }, res);
  assert.equal(update.mock.callCount(), 1);
  assert.match(res.body, /unsubscribed/);
  update.mock.restore();
});
