import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeSolves, withViewer } from '../services/topicSocial.js';

const tasks = [
  { _id: 't1', slug: 'hello', title: 'Hello World', category: 'basics' },
  { _id: 't2', slug: 'two-lines', title: 'Print Two Lines', category: 'basics' },
  { _id: 't3', slug: 'int', title: 'Declare an int', category: 'variables' },
];
const users = new Map([
  ['a', { _id: 'a', name: 'Asha', avatarUrl: null }],
  ['b', { _id: 'b', name: 'Bilal', avatarUrl: 'https://x/b.png' }],
  ['c', { _id: 'c', name: 'Chen', avatarUrl: null }],
]);
const at = (min) => new Date(Date.UTC(2026, 0, 1, 0, min));
const rows = [
  { task: 't1', user: 'a', at: at(1) },
  { task: 't2', user: 'a', at: at(5) },
  { task: 't1', user: 'b', at: at(3) },
  { task: 't1', user: 'c', at: at(9) },
  // A demo account or admin: not in `users`, so never counted or shown.
  { task: 't1', user: 'hidden', at: at(10) },
  { task: 't3', user: 'b', at: at(12) },
];

test('counts solvers per question and lists the latest faces first', () => {
  const s = summarizeSolves(rows, tasks, users);
  assert.equal(s.tasks.hello.solvers, 3);
  assert.deepEqual(s.tasks.hello.faces.map((f) => f.name), ['Chen', 'Bilal', 'Asha']);
  assert.equal(s.tasks['two-lines'].solvers, 1);
  assert.equal(s.learners, 3);
});

test('per topic: learners, who finished it, and faces newest first', () => {
  const s = summarizeSolves(rows, tasks, users);
  assert.equal(s.topics.basics.learners, 3);
  assert.equal(s.topics.basics.finished, 1);
  // Each learner once, by their latest solve in the topic: Chen (9), Asha (5), Bilal (3).
  assert.deepEqual(s.topics.basics.faces.map((f) => f.name), ['Chen', 'Asha', 'Bilal']);
  assert.deepEqual(s.topics.variables, { learners: 1, finished: 1, faces: [{ id: 'b', name: 'Bilal', avatarUrl: 'https://x/b.png' }] });
});

test('counts solves from the last day', () => {
  assert.equal(summarizeSolves(rows, tasks, users, at(12).getTime() + 1000).today, 5);
  assert.equal(summarizeSolves(rows, tasks, users, at(12).getTime() + 2 * 24 * 60 * 60 * 1000).today, 0);
});

test('ranks by questions solved, then by who got there first', () => {
  const s = summarizeSolves(rows, tasks, users);
  // Asha and Bilal both solved 2; Asha's latest solve is earlier, so she ranks first.
  assert.deepEqual(s.ranking.map((u) => u.id), ['a', 'b', 'c']);
});

test('recent solves are newest first and carry the question', () => {
  const s = summarizeSolves(rows, tasks, users);
  assert.equal(s.recent[0].name, 'Bilal');
  assert.equal(s.recent[0].category, 'variables');
  assert.equal(s.recent[1].slug, 'hello');
  assert.equal(s.recent.some((r) => r.id === 'hidden'), false);
});

test('the viewer sees the top list and their own place, or none before solving', () => {
  const s = summarizeSolves(rows, tasks, users);
  const asB = withViewer(s, users, 'b');
  assert.deepEqual(asB.me, { rank: 2, solved: 2 });
  assert.equal(asB.top[0].name, 'Asha');
  assert.equal(asB.top[0].rank, 1);
  assert.equal('ranking' in asB, false);
  assert.equal(withViewer(s, users, 'nobody').me, null);
});

test('an empty topic has no solvers', () => {
  const s = summarizeSolves([], [], new Map());
  assert.deepEqual(s.tasks, {});
  assert.deepEqual(s.topics, {});
  assert.equal(s.learners, 0);
});
