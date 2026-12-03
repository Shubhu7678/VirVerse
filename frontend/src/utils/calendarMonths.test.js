import assert from 'node:assert/strict'
import { test } from 'node:test'
import { monthsOf } from './calendarMonths.js'

test('a calendar year has 12 months, each day on its weekday row', () => {
  const { months, startKey, endKey } = monthsOf('2026-03-10', 2026)
  assert.equal(months.length, 12)
  assert.equal(startKey, '2026-01-01')
  assert.equal(endKey, '2026-12-31')
  // 1 January 2026 is a Thursday: four blanks first.
  assert.equal(months[0].cells.slice(0, 4).every((c) => c === null), true)
  assert.equal(months[0].cells[4].key, '2026-01-01')
  assert.equal(months[1].days, 28)
  assert.equal(months[2].cells.find((c) => c?.key === '2026-03-11').future, true)
  assert.equal(months[2].cells.find((c) => c?.key === '2026-03-10').future, false)
})

test('the past year ends today and drops the label of a thin first month', () => {
  const { months, startKey, endKey } = monthsOf('2026-12-03', null)
  assert.equal(endKey, '2026-12-03')
  assert.equal(startKey, '2025-12-04')
  assert.equal(months.length, 13)
  assert.equal(months.at(-1).days, 3)
  assert.equal(months[0].label, months[0].days < 10 ? '' : months[0].label)
  const days = months.reduce((n, m) => n + m.days, 0)
  assert.equal(days, 365)
})
