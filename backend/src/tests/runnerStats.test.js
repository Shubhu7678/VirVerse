import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recordFinished, recordLoad, recordRejected, recordStarted, resetStatsForTests, statsSnapshot } from '../services/executor/stats.js';

const load = { running: 1, runningInteractive: 1, queued: 2, maxConcurrent: 2, maxQueued: 10 };

test('runner stats count runs, waits, rejections and slot use per minute', () => {
  resetStatsForTests();
  recordStarted({ waitMs: 0, language: 'c' });
  recordStarted({ waitMs: 400, language: 'c' });
  recordStarted({ waitMs: 200, language: 'python' });
  recordRejected();
  recordFinished(60_000); // one of two slots busy for the whole minute
  recordLoad(2, 3);
  recordLoad(1, 0);

  const s = statsSnapshot(load);
  assert.deepEqual(s.now, { running: 1, runningInteractive: 1, queued: 2 });
  assert.deepEqual(s.peak, { running: 2, queued: 3 });
  assert.deepEqual(s.totals, { jobs: 3, rejected: 1 });
  assert.equal(s.lastHour.jobs, 3);
  assert.equal(s.lastHour.rejected, 1);
  assert.equal(s.lastHour.avgWaitMs, 200);
  assert.equal(s.lastHour.maxWaitMs, 400);
  assert.deepEqual(s.lastHour.byLanguage, { c: 2, python: 1 });
  assert.deepEqual(s.lastFiveMinutes, { jobs: 3, rejected: 1 });
  assert.equal(s.minutes.length, 60);
  assert.equal(s.minutes.at(-1).busyPercent, 50);
  assert.equal(s.minutes.at(-1).jobs, 3);
  assert.equal(s.minutes[0].jobs, 0);
});

test('runs older than an hour drop out of the figures', () => {
  resetStatsForTests();
  recordStarted({ waitMs: 0, language: 'c' });
  const later = statsSnapshot(load, Date.now() + 61 * 60_000);
  assert.equal(later.lastHour.jobs, 0);
  assert.equal(later.minutes.every((m) => m.jobs === 0), true);
  assert.equal(later.totals.jobs, 1);
});
