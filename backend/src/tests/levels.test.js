import assert from 'node:assert/strict';
import test from 'node:test';
import { levelsOf } from '../controllers/taskController.js';

test('counts every question per level, and what the learner solved or is still trying', () => {
  const rows = [
    { _id: { language: 'c', difficulty: 'Easy' }, n: 10 },
    { _id: { language: 'c', difficulty: 'Hard' }, n: 4 },
    { _id: { language: 'python', difficulty: 'Medium' }, n: 6 },
    { _id: { language: 'ruby', difficulty: 'Easy' }, n: 3 },
  ];
  const touched = [
    { _id: 't1', difficulty: 'Easy' }, // no language: an old C question
    { _id: 't2', language: 'c', difficulty: 'Easy' },
    { _id: 't3', language: 'c', difficulty: 'Hard' },
    { _id: 't4', language: 'python', difficulty: 'Medium' },
  ];
  const status = new Map([['t1', { status: 'completed' }], ['t2', { status: 'attempted' }], ['t3', { status: 'completed' }], ['t4', { status: 'attempted' }]]);
  const out = levelsOf(rows, touched, status);
  assert.deepEqual(out.c.Easy, { solved: 1, attempting: 1, total: 10 });
  assert.deepEqual(out.c.Hard, { solved: 1, attempting: 0, total: 4 });
  assert.deepEqual(out.python.Medium, { solved: 0, attempting: 1, total: 6 });
  assert.deepEqual(out.javascript.Easy, { solved: 0, attempting: 0, total: 0 });
  assert.equal('ruby' in out, false);
});
