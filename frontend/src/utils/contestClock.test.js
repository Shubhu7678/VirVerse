import assert from 'node:assert/strict'
import { test } from 'node:test'
import { contestLive, factorAt, worth, countdown } from './contestClock.js'

test('live from 8 PM to midnight India time', () => {
  assert.equal(contestLive(Date.parse('2026-12-03T14:29:00Z')), false)
  assert.equal(contestLive(Date.parse('2026-12-03T14:30:00Z')), true)
  assert.equal(contestLive(Date.parse('2026-12-03T18:29:00Z')), true)
  assert.equal(contestLive(Date.parse('2026-12-03T18:31:00Z')), false)
})

test('the same multiplier and points as the server', () => {
  const s = '2026-12-03T14:30:00Z'
  const l = '2026-12-03T18:10:00Z'
  assert.equal(factorAt(s, l, Date.parse(s)), 1)
  assert.equal(factorAt(s, l, Date.parse('2026-12-03T14:45:00Z')), 0.97)
  assert.equal(factorAt(s, l, Date.parse(l) + 60000), 0.5)
  assert.equal(worth(30000, 1), 75)
  assert.equal(worth(35000, 1), 71)
})

test('countdowns read naturally', () => {
  assert.equal(countdown(7500000), '2 h 05 m')
  assert.equal(countdown(249000), '4 m 09 s')
  assert.equal(countdown(11200), '12 s')
  assert.equal(countdown(-5), '0 s')
})

test('the best score falls with a late start, and waiting has a clear cost', async () => {
  const { bestScore, costOfWaiting, windowProgress, contestDay } = await import('./contestClock.js')
  const startsAt = '2026-12-03T14:30:00Z'
  const lastStartAt = '2026-12-03T18:10:00Z' // 220 minutes later
  assert.equal(bestScore(15, 1), 1500)
  assert.equal(bestScore(15, 0.5), 750)
  // 10 of 220 minutes, of the 750 points the multiplier can take away
  assert.equal(costOfWaiting(15, startsAt, lastStartAt, 10 * 60000), 34)
  assert.equal(windowProgress(startsAt, lastStartAt, Date.parse(startsAt) - 1000), 0)
  assert.equal(windowProgress(startsAt, lastStartAt, Date.parse('2026-12-03T16:20:00Z')), 0.5)
  assert.equal(windowProgress(startsAt, lastStartAt, Date.parse('2026-12-03T23:00:00Z')), 1)
  assert.equal(contestDay('2026-12-03'), 'Thu, 3 Dec')
})
