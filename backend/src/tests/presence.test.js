import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import Task from '../models/Task.js';
import User from '../models/User.js';
import { reportPresence, resetPresenceCacheForTests } from '../controllers/chatController.js';
import { describePath, describePaths, isPresencePath } from '../services/presence.js';

const fakeResponse = () => ({ body: null, code: 200, status(c) { this.code = c; return this }, json(b) { this.body = b; return this } });

test('learning pages get a readable line and a link; other pages a plain line', () => {
  assert.deepEqual(describePath('/topics/for-loops'), { text: 'Studying For Loops', language: 'c', to: '/topics/for-loops' });
  assert.equal(describePath('/python/quiz-zone').text, 'In the Python quiz zone');
  assert.equal(describePath('/javascript/playground').text, 'Coding in the JavaScript playground');
  assert.equal(describePath('/python').text, 'Browsing Python questions');
  assert.equal(describePath('/web-development/html-basics/3').text, 'Learning HTML');
  assert.deepEqual(describePath('/chat'), { text: 'In the community chat', language: null });
  // Admin pages and unknown pages say nothing about where someone is.
  assert.equal(describePath('/admin/students/1'), null);
  assert.equal(describePath('/javascript/admin'), null);
});

test('only plain page addresses are accepted', () => {
  for (const bad of ['', 'chat', '/chat?x=1', '/<script>', '/a b', `/${'x'.repeat(200)}`, 42, null]) assert.equal(isPresencePath(bad), false, String(bad));
  assert.equal(isPresencePath('/python/tasks/sum-of-two'), true);
});

test('question pages show the question title from the database', async () => {
  const original = Task.find;
  Task.find = () => ({ select() { return this }, lean: async () => [{ slug: 'sum-two', title: 'Sum of two numbers' }] });
  try {
    const [known, unknown] = await describePaths(['/tasks/sum-two', '/python/tasks/missing']);
    assert.equal(known.text, 'Solving “Sum of two numbers”');
    assert.equal(known.to, '/tasks/sum-two');
    assert.equal(unknown.text, 'Solving a Python question');
  } finally {
    Task.find = original;
  }
});

test('reporting a page stores it, but a bad path or a demo session stores nothing', async () => {
  const original = { updateOne: User.updateOne, countDocuments: User.countDocuments, find: User.find };
  const writes = [];
  User.updateOne = async (filter, update) => { writes.push(update) };
  User.countDocuments = async () => 0;
  User.find = () => ({ sort() { return this }, limit() { return this }, select() { return this }, lean: async () => [] });
  try {
    for (const [user, path] of [[{ _id: new mongoose.Types.ObjectId(), isDemo: false }, '/chat'], [{ _id: 'x', isDemo: false }, '/<b>'], [{ _id: 'y', isDemo: true }, '/chat']]) {
      resetPresenceCacheForTests();
      const res = fakeResponse();
      await reportPresence({ user, body: { path } }, res);
      assert.equal(res.code, 200);
      assert.deepEqual(res.body, { members: 0, online: 0, people: [] });
    }
    assert.equal(writes.length, 1);
    assert.equal(writes[0].activity.path, '/chat');
  } finally {
    Object.assign(User, original);
  }
});
