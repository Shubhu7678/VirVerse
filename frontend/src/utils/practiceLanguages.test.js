import assert from 'node:assert/strict'
import test from 'node:test'
import { PRACTICE_LANGUAGES, zonePath } from './practiceLanguages.js'

test('each language has its own quiz zone address', () => {
  assert.equal(zonePath('c'), '/quiz-zone')
  assert.equal(zonePath('javascript'), '/javascript/quiz-zone')
  assert.equal(zonePath('python', 'loops'), '/python/quiz-zone/loops')
  assert.deepEqual(Object.keys(PRACTICE_LANGUAGES), ['c', 'javascript', 'python'])
})
