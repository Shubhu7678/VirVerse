import assert from 'node:assert/strict';
import test from 'node:test';
import { pageTasks } from '../controllers/taskController.js';

const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const tasks = Array.from({ length: 30 }, (_, i) => ({
  id: String(i),
  slug: `q-${i + 1}`,
  title: i === 4 ? 'Reverse a string' : `Question ${String(i + 1).padStart(2, '0')}`,
  category: i < 15 ? 'basics' : 'loops',
  order: i + 1,
  difficulty: DIFFICULTIES[i % 3],
  status: i % 5 === 0 ? 'completed' : i % 5 === 1 ? 'attempted' : 'todo',
}));

test('returns one page and the size of the whole list', () => {
  const out = pageTasks(tasks, { page: '1', limit: '12' });
  assert.equal(out.tasks.length, 12);
  assert.equal(out.total, 30);
  assert.equal(out.page, 1);
  assert.deepEqual(out.tasks.map((t) => t.order), Array.from({ length: 12 }, (_, i) => i + 1));
});

test('the last page holds the remainder and out-of-range pages are clamped', () => {
  assert.equal(pageTasks(tasks, { page: 3, limit: 12 }).tasks.length, 6);
  const clamped = pageTasks(tasks, { page: 99, limit: 12 });
  assert.equal(clamped.page, 3);
  assert.equal(pageTasks(tasks, { page: -4, limit: 12 }).page, 1);
});

test('limit is clamped to 1..50 and defaults to 12', () => {
  assert.equal(pageTasks(tasks, { page: 1, limit: 500 }).limit, 50);
  assert.equal(pageTasks(tasks, { page: 1, limit: 0 }).limit, 12);
  assert.equal(pageTasks(tasks, { page: 1, limit: 'abc' }).limit, 12);
});

test('filters by difficulty, status and topic, and total follows the filtered list', () => {
  assert.equal(pageTasks(tasks, { page: 1, difficulty: 'Hard' }).total, 10);
  assert.ok(pageTasks(tasks, { page: 1, status: 'completed', limit: 50 }).tasks.every((t) => t.status === 'completed'));
  const loops = pageTasks(tasks, { page: 1, topic: 'loops', limit: 50 });
  assert.equal(loops.total, 15);
  assert.ok(loops.tasks.every((t) => t.category === 'loops'));
  assert.equal(pageTasks(tasks, { page: 1, topic: 'loops', difficulty: 'Easy', status: 'todo', limit: 50 }).tasks
    .every((t) => t.category === 'loops' && t.difficulty === 'Easy' && t.status === 'todo'), true);
});

test('search matches the title case-insensitively', () => {
  const out = pageTasks(tasks, { page: 1, search: '  REVERSE ' });
  assert.deepEqual(out.tasks.map((t) => t.slug), ['q-5']);
  assert.equal(pageTasks(tasks, { page: 1, search: 'nothing like this' }).total, 0);
});

test('sorts by order, reverse order, difficulty and title', () => {
  assert.equal(pageTasks(tasks, { page: 1, sort: 'order-desc', limit: 3 }).tasks[0].order, 30);
  const byDifficulty = pageTasks(tasks, { page: 1, sort: 'difficulty', limit: 50 }).tasks;
  assert.equal(byDifficulty[0].difficulty, 'Easy');
  assert.equal(byDifficulty.at(-1).difficulty, 'Hard');
  const byTitle = pageTasks(tasks, { page: 1, sort: 'title', limit: 50 }).tasks.map((t) => t.title);
  assert.deepEqual(byTitle, [...byTitle].sort((a, b) => a.localeCompare(b)));
  // An unknown sort falls back to question order.
  assert.equal(pageTasks(tasks, { page: 1, sort: 'bogus', limit: 1 }).tasks[0].order, 1);
});

test('an empty list still returns a valid first page', () => {
  assert.deepEqual(pageTasks([], { page: 1 }), { tasks: [], page: 1, limit: 12, total: 0 });
});
