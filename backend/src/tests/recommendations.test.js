import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recommend, reasonFor, score } from '../services/recommendations.js';

const q = (n, category, difficulty, order, language = 'c') => ({ _id: `id${n}`, slug: `q${n}`, title: `Question ${n}`, category, difficulty, order, language });
const solvedTask = q(5, 'loops', 'Easy', 105);

test('the same topic and level, further on, comes first', () => {
  const candidates = [
    q(1, 'loops', 'Easy', 101), // same topic and level, but behind us
    q(6, 'loops', 'Easy', 106), // same topic, same level, ahead
    q(7, 'loops', 'Medium', 107), // a little harder
    q(8, 'loops', 'Hard', 108), // much harder
    q(9, 'arrays', 'Easy', 201), // next topic
  ];
  const out = recommend({ task: solvedTask, candidates, solved: new Set() });
  assert.deepEqual(out.map((r) => r.slug), ['q6', 'q7', 'q1']);
  assert.equal(out[0].reason, 'Same topic, same level');
  assert.equal(out[1].reason, 'Same topic, a little harder');
});

test('solved questions, the question itself and ones the student cannot open are left out', () => {
  const candidates = [solvedTask, q(6, 'loops', 'Easy', 106), q(7, 'loops', 'Easy', 107), q(8, 'loops', 'Easy', 108)];
  const out = recommend({ task: solvedTask, candidates, solved: new Set(['id6']), canOpen: (c) => c.slug !== 'q7' });
  assert.deepEqual(out.map((r) => r.slug), ['q8']);
});

test('when the topic is used up it moves on to the next topic', () => {
  const candidates = [q(10, 'arrays', 'Easy', 201), q(11, 'arrays', 'Medium', 202)];
  const out = recommend({ task: solvedTask, candidates, solved: new Set() });
  assert.deepEqual(out.map((r) => r.slug), ['q10', 'q11']);
  assert.equal(out[0].reason, 'Moves on to the next topic');
});

test('an easier question in the same topic is a warm-up and ranks below same-level ones', () => {
  const hard = q(20, 'loops', 'Hard', 120);
  const easy = q(3, 'loops', 'Easy', 103);
  assert.equal(reasonFor(hard, easy), 'Same topic, an easier warm-up');
  assert.ok(score(solvedTask, q(6, 'loops', 'Easy', 106)) > score(solvedTask, q(1, 'loops', 'Easy', 101)));
  assert.deepEqual(recommend({ task: solvedTask, candidates: [], solved: new Set() }), []);
});
