import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activePerDay, buildFunnel, fillDays, lastDays } from '../services/analytics.js';

test('lastDays ends today and is oldest first', () => {
  assert.deepEqual(lastDays(3, new Date('2026-03-10T15:00:00Z')), ['2026-03-08', '2026-03-09', '2026-03-10']);
});

test('days without rows are filled with zero', () => {
  const keys = lastDays(3, new Date('2026-03-10T00:00:00Z'));
  assert.deepEqual(fillDays(keys, [{ date: '2026-03-09', count: 4 }]).map((d) => d.count), [0, 4, 0]);
});

test('a person active twice in one day counts once', () => {
  const keys = ['2026-03-09', '2026-03-10'];
  const out = activePerDay(keys, [{ day: '2026-03-10', user: 'a' }, { day: '2026-03-10', user: 'a' }, { day: '2026-03-10', user: 'b' }, { day: '2026-03-01', user: 'c' }]);
  assert.deepEqual(out.map((d) => d.count), [0, 2]);
});

test('the funnel shows how many are lost at each step', () => {
  const people = [
    { attempted: 3, solved: 0, days: 1 },
    { attempted: 8, solved: 6, days: 3 },
    { attempted: 2, solved: 1, days: 1 },
  ];
  const f = buildFunnel(5, people);
  assert.deepEqual(f.map((s) => s.count), [5, 3, 2, 1, 1]);
  assert.deepEqual(f.map((s) => s.lost), [0, 2, 1, 1, 0]);
  assert.equal(f[1].percent, 60);
  assert.equal(buildFunnel(0, [])[1].percent, 0);
});
