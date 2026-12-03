import assert from 'node:assert/strict';
import test from 'node:test';
import { istDate, shiftDate, windowOf, phaseOf, startFactor, pointsFor, rankEntries, validateQuestions, bonusFor } from '../services/contestRules.js';

test('the contest day is the India date, and runs 8 PM to 12 AM IST', () => {
  // 18:40 UTC is 00:10 IST the next day.
  assert.equal(istDate(Date.parse('2026-12-03T18:40:00Z')), '2026-12-04');
  assert.equal(istDate(Date.parse('2026-12-03T18:20:00Z')), '2026-12-03');
  const w = windowOf('2026-12-03');
  assert.equal(w.startsAt.toISOString(), '2026-12-03T14:30:00.000Z');
  assert.equal(w.endsAt.toISOString(), '2026-12-03T18:30:00.000Z');
  assert.equal(w.lastStartAt.toISOString(), '2026-12-03T18:10:00.000Z');
  assert.equal(shiftDate('2026-12-31', 1), '2027-01-01');
});

test('phases: soon, open, too late to start, closed', () => {
  const w = windowOf('2026-12-03');
  assert.equal(phaseOf(w, Date.parse('2026-12-03T14:29:59Z')), 'soon');
  assert.equal(phaseOf(w, Date.parse('2026-12-03T14:30:00Z')), 'open');
  assert.equal(phaseOf(w, Date.parse('2026-12-03T18:15:00Z')), 'late');
  assert.equal(phaseOf(w, Date.parse('2026-12-03T18:30:00Z')), 'closed');
});

test('starting later lowers the multiplier, from 1 at 8 PM to 0.5 at the last start', () => {
  const w = windowOf('2026-12-03');
  assert.equal(startFactor(w, w.startsAt), 1);
  assert.equal(startFactor(w, new Date(w.startsAt.getTime() + 15 * 60000)), 0.966);
  assert.equal(startFactor(w, w.lastStartAt), 0.5);
  assert.equal(startFactor(w, new Date(w.startsAt.getTime() - 60000)), 1);
});

test('faster correct answers score more; wrong answers score nothing', () => {
  assert.equal(pointsFor({ correct: true, ms: 0, factor: 1 }), 100);
  assert.equal(pointsFor({ correct: true, ms: 30000, factor: 1 }), 75);
  assert.equal(pointsFor({ correct: true, ms: 35000, factor: 1 }), 71);
  assert.equal(pointsFor({ correct: true, ms: 90000, factor: 1 }), 50);
  assert.equal(pointsFor({ correct: true, ms: 30000, factor: 0.966 }), 72);
  assert.equal(pointsFor({ correct: false, ms: 1000, factor: 1 }), 0);
});

test('ranks by points, then time spent, then who started first', () => {
  const at = (m) => new Date(Date.UTC(2026, 0, 1, 14, 30 + m));
  const ranked = rankEntries([
    { id: 'a', points: 300, totalMs: 40000, startedAt: at(5) },
    { id: 'b', points: 320, totalMs: 90000, startedAt: at(9) },
    { id: 'c', points: 300, totalMs: 40000, startedAt: at(1) },
    { id: 'd', points: 300, totalMs: 20000, startedAt: at(30) },
  ]);
  assert.deepEqual(ranked.map((e) => e.id), ['b', 'd', 'c', 'a']);
});

test('admin questions are checked', () => {
  const ok = { text: 'Which prints text in C?', options: ['printf', 'scanf', 'main'], answer: 0 };
  assert.equal(validateQuestions([ok]), null);
  assert.match(validateQuestions([]), /at least one/);
  assert.match(validateQuestions(Array(16).fill(ok)), /at most 15/);
  assert.match(validateQuestions([{ ...ok, options: ['a'] }]), /2 to 4 options/);
  assert.match(validateQuestions([{ ...ok, options: ['a', ' a'] }]), /same option twice/);
  assert.equal(validateQuestions([{ ...ok, options: ['HELLO', 'hello'], answer: 0 }]), null);
  assert.match(validateQuestions([{ ...ok, answer: 3 }]), /correct option for question 1/);
  assert.match(validateQuestions([ok, { ...ok, text: ' ' }]), /Question 2 needs its text/);
});

test('one tenth of a contest score goes to the main points', () => {
  assert.equal(bonusFor(1214), 121);
  assert.equal(bonusFor(1500), 150);
  assert.equal(bonusFor(75), 8);
  assert.equal(bonusFor(4), 0);
  assert.equal(bonusFor(0), 0);
});
